import { getAuth } from "@/server/auth";

const MAX_BODY = 32 * 1024;

/** Sign-in forms are tiny. Anything big, or sent without saying how big, is refused unread. */
const isTooBig = ({ headers }: Request): boolean => headers.has("transfer-encoding") || Number(headers.get("content-length") ?? 0) > MAX_BODY;

const handle = async (request: Request): Promise<Response> => {
  if (isTooBig(request)) return new Response(null, { status: 413 });
  return (await getAuth()).handler(request);
};
export { handle as GET, handle as POST };
