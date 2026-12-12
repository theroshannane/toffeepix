import { renderCut } from "../cut";
import { ProviderError, type Provider } from "./types";

/** Our own server. Joins finished pieces into a film, in one go. */
export const studio: Provider = {
  id: "studio",
  isConfigured: () => true,
  submit: async ({ cut, cutFiles, aspect }) => {
    if (!cut || !cutFiles) throw new ProviderError("BAD_REQUEST", "There is nothing to put together.", false);
    return { state: "done", outputs: [{ bytes: await renderCut(cut, aspect, cutFiles) }] };
  },
  poll: async () => ({ state: "failed", code: "LOST", message: "The film was interrupted. Try again." }),
  cancel: async () => false,
};
