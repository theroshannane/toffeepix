import type { Context } from "hono";
import { z } from "zod";
import type { Db } from "../db/client";
import { AppError } from "../errors";
import type { Session } from "../session";

export interface ApiEnv { Variables: { db: Db; who: Session } }
export type Ctx = Context<ApiEnv>;

export const ok = (c: Ctx, data: unknown, status: 200 | 201 = 200): Response => c.json({ success: true, data }, status);

/** Checks the request body against its shape. The first problem is shown to the person. */
export async function body<T extends z.ZodType>(c: Ctx, shape: T): Promise<z.infer<T>> {
  let raw: unknown;
  try { raw = await c.req.json(); } catch { throw new AppError("INVALID", "The request could not be read"); }
  return check(shape, raw);
}

export function query<T extends z.ZodType>(c: Ctx, shape: T): z.infer<T> {
  return check(shape, c.req.query());
}

function check<T extends z.ZodType>(shape: T, raw: unknown): z.infer<T> {
  const parsed = shape.safeParse(raw);
  if (parsed.success) return parsed.data;
  const issue = parsed.error.issues[0];
  throw new AppError("INVALID", issue ? `${issue.path.length > 0 ? `${issue.path.join(".")}: ` : ""}${issue.message}` : "Something in the request is not right");
}

/** The id in the address. Anything that is not an id is simply not found. */
export function idParam(c: Ctx): string {
  const parsed = z.uuid().safeParse(c.req.param("id"));
  if (!parsed.success) throw new AppError("NOT_FOUND", "Not found");
  return parsed.data;
}

export const Id = z.uuid();
export const Paging = { limit: z.coerce.number().int().min(1).max(100).default(40), before: z.iso.datetime().optional() };
