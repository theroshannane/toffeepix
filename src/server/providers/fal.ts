import sharp from "sharp";
import { shrunkSize, SIZES, underOneMegapixel } from "@/lib/models";
import { DEFAULT_VOICE, readDialogue } from "@/lib/sound";
import { burnCaptions, captionLines, speechTrack, wordsFromScribe } from "../captions";
import { env } from "../env";
import { signedAssetUrl } from "../storage";
import { ProviderError, type FileRole, type Output, type Provider, type ProviderJob, type StepResult } from "./types";

const QUEUE = "https://queue.fal.run";
const POLL_MS = { image: 2_000, video: 6_000, audio: 2_000, model: 4_000 };
/** The most words a 3D model reads. */
const OBJECT_PROMPT = 1000;

/** One narrator, or two people talking. Directions are sent apart from the words, so they are not read aloud. */
function speech(job: ProviderJob): Record<string, unknown> {
  const { voices = [], style = "" } = job.sound ?? {};
  const direction = style ? { style_instructions: style } : {};
  const turns = voices.length === 2 ? readDialogue(job.prompt) : null;
  if (!turns) return { prompt: job.prompt, voice: voices[0] ?? DEFAULT_VOICE, ...direction };
  const speakers = [...new Set(turns.map((t) => t.speaker))].map((speaker_id, i) => ({ speaker_id, voice: voices[i] }));
  return { speakers, turns: turns.map((t) => ({ speaker_id: t.speaker, text: t.text })), ...direction };
}

/** The endpoint and body for each model. Field names come from fal's published schemas. */
/** Files sent inline instead of by link, when they had to be changed first. */
export interface Inline { image?: string; mask?: string; audio?: string }

/** Repaint is billed per started megapixel, so a picture just over a whole megapixel, and its mask, go a little smaller. */
async function repaintInline(job: ProviderJob): Promise<Inline> {
  const [image, mask] = [job.references[0], job.files?.mask];
  if (!image || !mask) return {};
  const { width, height } = await sharp(image.path).metadata();
  if (!width || !height) return {};
  const [w, h] = shrunkSize(width, height);
  if (w === width && h === height) return {};
  const [picture, cover] = await Promise.all([
    sharp(image.path).resize(w, h, { fit: "fill" }).jpeg({ quality: 92 }).toBuffer(),
    sharp(mask.path).resize(w, h, { fit: "fill" }).png().toBuffer(),
  ]);
  return { image: `data:image/jpeg;base64,${picture.toString("base64")}`, mask: `data:image/png;base64,${cover.toString("base64")}` };
}

/** Speech-to-text gets only the sound, small enough to send inline. A video with no sound is stopped here, before anything is paid. */
async function speechInline(job: ProviderJob): Promise<Inline> {
  const video = job.files?.video;
  if (!video) throw new ProviderError("BAD_REQUEST", "There is no video to caption.", false);
  const sound = await speechTrack(video.path);
  if (!sound) throw new ProviderError("NO_SOUND", "This video has no sound, so there is nothing to caption.", false);
  return { audio: `data:audio/mpeg;base64,${sound.toString("base64")}` };
}

/** Turns the words that were heard into captions on the video. */
async function captioned(job: ProviderJob, body: unknown): Promise<StepResult> {
  const video = job.files?.video;
  if (!video) return { state: "failed", code: "MISSING_REFERENCE", message: "The video was deleted before the captions were added." };
  const lines = captionLines(wordsFromScribe(body), job.durationSec);
  if (lines.length === 0) return { state: "failed", code: "NO_SPEECH", message: "No speech was heard in this video, so no captions were added." };
  return { state: "done", outputs: [{ bytes: await burnCaptions(video.path, lines) }] };
}

export function falRequest(job: ProviderJob, inline: Inline = {}): { endpoint: string; body: Record<string, unknown> } {
  const refs = job.references.map((r) => signedAssetUrl(r.assetId));
  const [width, height] = SIZES[job.aspect];
  const file = (role: FileRole) => (job.files?.[role] ? signedAssetUrl(job.files[role].assetId) : undefined);
  switch (job.model.id) {
    case "z-image-turbo":
      return { endpoint: "fal-ai/z-image/turbo", body: { prompt: job.prompt, image_size: { width, height }, num_images: 1, output_format: "jpeg", enable_safety_checker: true } };
    case "qwen-image": {
      const [w, h] = underOneMegapixel(job.aspect);
      return { endpoint: "fal-ai/qwen-image", body: { prompt: job.prompt, image_size: { width: w, height: h }, num_images: 1, output_format: "jpeg", enable_safety_checker: true } };
    }
    case "nano-banana-2":
      return refs.length > 0
        ? { endpoint: "fal-ai/nano-banana-2/edit", body: { prompt: job.prompt, image_urls: refs, aspect_ratio: job.aspect, resolution: "1K", num_images: 1, output_format: "jpeg" } }
        : { endpoint: "fal-ai/nano-banana-2", body: { prompt: job.prompt, aspect_ratio: job.aspect, resolution: "1K", num_images: 1, output_format: "jpeg" } };
    case "voice-lite":
      return { endpoint: "google/gemini-3.8-flash-lite-tts", body: speech(job) };
    case "voice-best":
      return { endpoint: "google/gemini-3.8-flash-tts", body: speech(job) };
    case "music-stable":
      return { endpoint: "fal-ai/stable-audio-3/medium/text-to-audio", body: { prompt: job.prompt, duration: job.durationSec, output_format: "mp3", enable_safety_checker: true } };
    case "music-ace":
      return { endpoint: "fal-ai/ace-step", body: { tags: job.prompt, lyrics: "[instrumental]", duration: job.durationSec, enable_safety_checker: true } };
    case "music-lyria":
      return { endpoint: "google/lyria-3.5", body: { prompt: job.prompt, enable_safety_checker: true } };
    case "sound-eleven":
      return { endpoint: "elevenlabs/sound-effects/v3", body: { text: job.prompt, duration_seconds: job.durationSec, loop: job.sound?.loop ?? false, enable_safety_checker: true } };
    case "background-remove":
      return { endpoint: "fal-ai/bria/background/remove", body: { image_url: refs[0] } };
    case "object-erase":
      return file("mask")
        ? { endpoint: "fal-ai/object-removal/mask", body: { image_url: refs[0], mask_url: file("mask"), model: "best_quality" } }
        : { endpoint: "fal-ai/object-removal", body: { image_url: refs[0], prompt: job.prompt, model: "best_quality" } };
    case "repaint":
      return { endpoint: "fal-ai/flux-pro/v1/fill", body: { prompt: job.prompt, image_url: inline.image ?? refs[0], mask_url: inline.mask ?? file("mask"), num_images: 1, output_format: "jpeg" } };
    case "expand":
      return { endpoint: "fal-ai/flux-2-pro/outpaint", body: { image_url: refs[0], ...Object.fromEntries(Object.entries(job.expand ?? {}).map(([side, pixels]) => [`expand_${side}`, pixels])), output_format: "jpeg" } };
    case "upscale":
      return { endpoint: "topaz/upscale/image/precision", body: { image_url: refs[0], upscale_factor: 2, output_format: job.references[0]?.mime === "image/jpeg" ? "jpeg" : "png" } };
    case "video-edit":
      return { endpoint: "blackforestlabs/flux-3/edit-video", body: { prompt: job.prompt, video_url: file("video") } };
    case "video-extend":
      return { endpoint: "minimax/h3-max-turbo/extend-video", body: { prompt: job.prompt, video_url: file("video"), duration: job.durationSec, resolution: "768P", output: "extended" } };
    case "video-upscale":
      return { endpoint: "fal-ai/bytedance-upscaler/upscale/video", body: { video_url: file("video"), target_resolution: "1080p", target_fps: 30 } };
    case "video-reframe":
      return { endpoint: "minimax/h3-max/reframe-video", body: { video_url: file("video"), aspect_ratio: job.aspect, resolution: "768p" } };
    case "captions":
      return { endpoint: "fal-ai/elevenlabs/speech-to-text", body: { audio_url: inline.audio ?? file("video"), tag_audio_events: false, diarize: false } };
    case "lip-sync":
      return { endpoint: "veed/lipsync/v2", body: { video_url: file("video"), audio_url: file("audio") } };
    case "motion-lite":
      return { endpoint: "fal-ai/bytedance/dreamactor/v2", body: { image_url: refs[0], video_url: file("video") } };
    case "motion-best":
      return { endpoint: "fal-ai/kling-video/v3/standard/motion-control", body: { image_url: refs[0], video_url: file("video"), character_orientation: "video", keep_original_sound: true, ...(job.prompt ? { prompt: job.prompt } : {}) } };
    case "world-film":
      return { endpoint: "minimax/h3-max/3d-to-video", body: { video_url: file("video"), resolution: "768P", ...(job.prompt ? { prompt: job.prompt } : {}), ...(refs.length > 0 ? { reference_image_urls: refs } : {}) } };
    case "object-fast": {
      const common = { tier: "Gen-2.5-Low", material: "PBR", geometry_file_format: "glb" };
      return refs.length > 0
        ? { endpoint: "fal-ai/hyper3d/rodin/v2.5/fast", body: { ...common, image_urls: refs, prompt: job.prompt.slice(0, OBJECT_PROMPT) } }
        : { endpoint: "fal-ai/hyper3d/rodin/v2.5/text-to-3d/fast", body: { ...common, prompt: job.prompt.slice(0, OBJECT_PROMPT) } };
    }
    case "object-tripo":
      return refs.length > 0
        ? { endpoint: "tripo3d/h3.1/image-to-3d", body: { image_url: refs[0], texture: true, pbr: true } }
        : { endpoint: "tripo3d/h3.1/text-to-3d", body: { prompt: job.prompt.slice(0, OBJECT_PROMPT), texture: true, pbr: true } };
    case "object-hunyuan":
      return refs.length > 0
        ? { endpoint: "fal-ai/hunyuan-3d/v3.1/pro/image-to-3d", body: { input_image_url: refs[0] } }
        : { endpoint: "fal-ai/hunyuan-3d/v3.1/pro/text-to-3d", body: { prompt: job.prompt.slice(0, OBJECT_PROMPT) } };
    case "h3-turbo-480":
    case "h3-turbo-768": {
      const common = { prompt: job.prompt, duration: job.durationSec, resolution: job.model.id === "h3-turbo-480" ? "480P" : "768P", prompt_expansion_mode: "balanced", enable_safety_checker: true };
      return refs.length > 0
        ? { endpoint: "minimax/h3-max-turbo/image-to-video", body: { ...common, image_url: refs[0] } }
        : { endpoint: "minimax/h3-max-turbo/text-to-video", body: { ...common, aspect_ratio: job.aspect } };
    }
    case "ltx-2.3": {
      const common = { prompt: job.prompt, duration: job.durationSec, resolution: "1080p", generate_audio: true, enable_safety_checker: true };
      return refs.length > 0
        ? { endpoint: "fal-ai/ltx-2.3/image-to-video", body: { ...common, image_url: refs[0] } }
        : { endpoint: "fal-ai/ltx-2.3/text-to-video", body: { ...common, aspect_ratio: job.aspect } };
    }
    case "kling-v3-pro": {
      const common = { prompt: job.prompt, duration: String(job.durationSec), generate_audio: true, enable_safety_checker: true };
      return refs.length > 0
        ? { endpoint: "fal-ai/kling-video/v3/pro/image-to-video", body: { ...common, start_image_url: refs[0] } }
        : { endpoint: "fal-ai/kling-video/v3/pro/text-to-video", body: { ...common, aspect_ratio: job.aspect } };
    }
    default:
      throw new ProviderError("UNKNOWN_MODEL", `No fal request for ${job.model.id}`, false);
  }
}

/** Finds the files in a result. fal names them images, image, video or audio, and a 3D object model_mesh or model_glb. */
export function falOutputs(result: unknown): StepResult {
  const r = (result ?? {}) as { images?: { url?: string }[]; image?: { url?: string }; video?: { url?: string }; audio?: { url?: string }; model_mesh?: { url?: string }; model_glb?: { url?: string }; rendered_image?: { url?: string } | null; thumbnail?: { url?: string } | null; has_nsfw_concepts?: boolean[] };
  if (r.has_nsfw_concepts?.some(Boolean)) return { state: "failed", code: "SAFETY", message: "The safety filter blocked this one. Try different wording." };
  const object = r.model_glb?.url ?? r.model_mesh?.url;
  if (object) return { state: "done", outputs: [{ url: object, coverUrl: r.rendered_image?.url ?? r.thumbnail?.url }] };
  const urls = [...(r.images ?? []), r.image, r.video, r.audio].map((f) => f?.url).filter((u): u is string => typeof u === "string");
  if (urls.length === 0) return { state: "failed", code: "NO_OUTPUT", message: "The model finished without making a file." };
  return { state: "done", outputs: urls.map((url): Output => ({ url })) };
}

async function call(url: string, init: RequestInit = {}): Promise<{ status: number; body: unknown }> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, redirect: "error", signal: AbortSignal.timeout(30_000), headers: { Authorization: `Key ${env.falKey}`, "Content-Type": "application/json" } });
  } catch {
    throw new ProviderError("UNREACHABLE", "The AI provider could not be reached", true);
  }
  if (res.status === 429 || res.status >= 500) throw new ProviderError("BUSY", `The AI provider is busy (${res.status})`, true);
  if (res.status === 401 || res.status === 403) throw new ProviderError("PROVIDER_AUTH", "The AI provider refused our key or the account is out of credit", false);
  return { status: res.status, body: await res.json().catch(() => null) };
}

/** fal returns the links to follow. They are only used if they stay on fal's queue. */
function queueUrl(meta: Record<string, unknown>, name: string): string {
  const value = meta[name];
  if (typeof value !== "string" || !value.startsWith(`${QUEUE}/`)) throw new ProviderError("BAD_RESPONSE", "The AI provider sent an unexpected answer", false);
  return value;
}

/** fal explains a refusal in `detail`: a sentence, or a list of problems. */
function refusal(body: unknown): string {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string") return detail.slice(0, 300);
  const first = Array.isArray(detail) ? (detail[0] as { msg?: unknown } | undefined)?.msg : undefined;
  return typeof first === "string" ? first.slice(0, 300) : "The model could not make this one.";
}

export const fal: Provider = {
  id: "fal",
  isConfigured: () => env.falKey !== "",

  async submit(job) {
    const inline = job.model.id === "repaint" ? await repaintInline(job) : job.model.id === "captions" ? await speechInline(job) : {};
    const { endpoint, body } = falRequest(job, inline);
    const isPublic = env.appUrl.startsWith("https://");
    const hook = isPublic ? `?fal_webhook=${encodeURIComponent(`${env.appUrl}/api/v1/webhooks/fal`)}` : "";
    const res = await call(`${QUEUE}/${endpoint}${hook}`, { method: "POST", body: JSON.stringify(body) });
    const sent = res.body as { request_id?: string; status_url?: string; response_url?: string; cancel_url?: string } | null;
    if (res.status >= 400 || !sent?.request_id) return { state: "failed", code: "REFUSED", message: refusal(res.body) };
    return { state: "pending", requestId: sent.request_id, meta: { status_url: sent.status_url, response_url: sent.response_url, cancel_url: sent.cancel_url }, checkInMs: POLL_MS[job.model.kind] };
  },

  async poll(job) {
    const status = (await call(queueUrl(job.meta, "status_url"))).body as { status?: string; error?: string } | null;
    if (status?.status !== "COMPLETED") return { state: "pending", requestId: job.requestId ?? "", checkInMs: POLL_MS[job.model.kind] };
    if (status.error) return { state: "failed", code: "MODEL_FAILED", message: status.error.slice(0, 300) };
    const result = await call(queueUrl(job.meta, "response_url"));
    if (result.status >= 400) return { state: "failed", code: "MODEL_FAILED", message: refusal(result.body) };
    if (job.model.id === "captions") return captioned(job, result.body);
    return falOutputs(result.body);
  },

  async cancel(job) {
    // A job already running may still finish and be billed, so only a waiting one counts as cancelled.
    const status = (await call(queueUrl(job.meta, "status_url"))).body as { status?: string } | null;
    if (status?.status !== "IN_QUEUE") return false;
    const res = await call(queueUrl(job.meta, "cancel_url"), { method: "PUT" });
    return res.status < 300;
  },
};
