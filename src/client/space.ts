import { api } from "./api";

/** Moves the person into a workspace. A full reload, so every page sees the new one. */
export async function switchTo(workspaceId: string): Promise<void> {
  await api("/team/switch", { json: { workspaceId } });
  window.location.assign("/home");
}
