import type { ProviderId } from "@/lib/models";
import { fal } from "./fal";
import { google } from "./google";
import { sandbox } from "./sandbox";
import { studio } from "./studio";
import type { Provider } from "./types";

export const providers: Record<ProviderId, Provider> = { fal, google, sandbox, studio };

export const availableProviders = (): Set<ProviderId> => new Set(Object.values(providers).filter((p) => p.isConfigured()).map((p) => p.id));
