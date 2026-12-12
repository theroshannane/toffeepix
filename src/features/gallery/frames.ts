import type { Asset, Job } from "@/client/api";
import { SIZES } from "@/lib/models";

export interface Frame { key: string; ratio: number; job: Job | null; asset: Asset | null }

const SOUND_RATIO = 1.6;
const assetRatio = (a: Asset) => (a.kind === "audio" ? SOUND_RATIO : a.width && a.height ? a.width / a.height : 1);
const jobRatio = (j: Job) => (j.asset ? assetRatio(j.asset) : j.kind === "audio" ? SOUND_RATIO : SIZES[j.aspect][0] / SIZES[j.aspect][1]);

/** A job in the sheet: running, failed, or finished with its file still here. */
export function framesFromJobs(jobs: Job[]): Frame[] {
  return jobs.filter((j) => j.status !== "cancelled" && (j.status !== "completed" || j.asset)).map((job) => ({ key: job.id, ratio: jobRatio(job), job, asset: job.asset }));
}

export const framesFromAssets = (assets: Asset[]): Frame[] => assets.map((asset) => ({ key: asset.id, ratio: assetRatio(asset), job: null, asset }));

export const frameNumber = (index: number): string => String(index + 1).padStart(2, "0");

/** Where to go to make something like this again. */
export function createLink(job: Pick<Job, "kind" | "prompt" | "aspect" | "durationSec" | "references" | "projectId" | "sound" | "filmId" | "characterIds" | "tool" | "parentId" | "designId">): string {
  if (job.filmId) return `/film/${job.filmId}`;
  if (job.designId) return `/designs/${job.designId}`;
  if (job.kind === "model") return `/objects?${new URLSearchParams({ prompt: job.prompt, ...(job.references[0] ? { ref: job.references[0] } : {}) })}`;
  if (job.tool === "motion") return `/motion${job.parentId ? `?ref=${job.parentId}` : ""}`;
  if (job.sound) {
    const { use, voices, style } = job.sound;
    return `/sound?${new URLSearchParams({ use, text: job.prompt, ...(voices.length > 0 ? { voices: voices.join(",") } : {}), ...(style ? { style } : {}), ...(job.durationSec ? { seconds: String(job.durationSec) } : {}) })}`;
  }
  const q = new URLSearchParams({ kind: job.kind, prompt: job.prompt, aspect: job.aspect });
  if (job.durationSec) q.set("seconds", String(job.durationSec));
  // A character brings their own pictures along, so those are not listed twice.
  if (job.characterIds.length > 0) q.set("character", job.characterIds.join(","));
  else if (job.references.length > 0) q.set("ref", job.references.join(","));
  if (job.projectId) q.set("project", job.projectId);
  return `/create?${q}`;
}

export const inCredits = (n: number): string => `${n} ${n === 1 ? "credit" : "credits"}`;
