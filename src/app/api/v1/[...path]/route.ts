import { createApi } from "@/server/api/app";
import { getAuth } from "@/server/auth";
import { getDb } from "@/server/db/client";

const api = createApi({ db: getDb, user: async (headers) => (await (await getAuth()).api.getSession({ headers }))?.user ?? null });
const handle = (request: Request): Response | Promise<Response> => api.fetch(request);
export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
