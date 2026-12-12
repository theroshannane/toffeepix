import type { Aspect, AudioUse, Model, ProviderId } from "@/lib/models";
import type { Cut, CutFiles } from "../cut";

export interface Reference { assetId: string; mime: string; path: string }

export type FileRole = "video" | "audio" | "mask";
export type Sides = Record<"left" | "right" | "top" | "bottom", number>;

/** How a sound should be made. Two voices make a dialogue. */
export interface Sound { use: AudioUse; voices: string[]; style: string; loop: boolean }

export interface ProviderJob {
  id: string;
  model: Model;
  prompt: string;
  aspect: Aspect;
  durationSec: number;
  references: Reference[];
  /** The clip, voice or mask a tool works on. */
  files?: Partial<Record<FileRole, Reference>>;
  /** Pixels to add on each side. */
  expand?: Sides;
  sound?: Sound;
  cut?: Cut;
  cutFiles?: CutFiles;
  requestId: string | null;
  meta: Record<string, unknown>;
}

/** Either a link to fetch or the bytes themselves. A 3D object may come with a picture of itself. */
export type Output = ({ url: string } | { bytes: Buffer }) & { coverUrl?: string };

export type StepResult =
  | { state: "pending"; requestId: string; meta?: Record<string, unknown>; checkInMs?: number }
  | { state: "done"; outputs: Output[] }
  | { state: "failed"; code: string; message: string };

export interface Provider {
  id: ProviderId;
  isConfigured: () => boolean;
  /** Starts the work. May finish straight away. */
  submit: (job: ProviderJob) => Promise<StepResult>;
  /** Asks how pending work is going. */
  poll: (job: ProviderJob) => Promise<StepResult>;
  /** True when the provider confirmed the work will not run. */
  cancel: (job: ProviderJob) => Promise<boolean>;
}

/** Trouble reaching the provider. `retryable` means the work was not accepted, so trying again is free. */
export class ProviderError extends Error {
  constructor(readonly code: string, message: string, readonly retryable: boolean) { super(message); }
}
