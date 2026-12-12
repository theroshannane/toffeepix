/** What a developer can be told about, by web address. */
export const EVENTS = {
  "job.done": "A picture, video, sound or 3D file is ready",
  "job.failed": "Something could not be made. Its credits came back",
  "run.waiting": "A workflow or agent needs a yes from someone",
  "run.done": "A workflow or agent finished",
  "run.failed": "A workflow or agent stopped with a problem",
  "review.answered": "A client approved, asked for a change or commented",
} as const;
export type EventName = keyof typeof EVENTS;
export const EVENT_NAMES = Object.keys(EVENTS) as EventName[];

/** How long to wait before trying a delivery again, by the number of tries so far. */
export const RETRY_AFTER_SEC = [60, 300, 1800, 7200, 21600];
export const MOST_TRIES = RETRY_AFTER_SEC.length + 1;
