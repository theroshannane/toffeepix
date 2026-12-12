import { env } from "./env";

/** The only emails we send. The words live in the n8n workflow, so a leaked token cannot send anything else. */
export interface Mail { to: string; kind: "reset"; link: string }

export const isMailConnected = (): boolean => env.mailWebhookUrl !== "" && env.mailToken !== "";

export async function sendMail(mail: Mail): Promise<void> {
  if (!isMailConnected()) throw new Error("Email is not connected");
  const res = await fetch(env.mailWebhookUrl, { method: "POST", signal: AbortSignal.timeout(20_000), headers: { "Content-Type": "application/json", "X-Mail-Token": env.mailToken }, body: JSON.stringify(mail) });
  if (!res.ok) throw new Error(`The mail workflow answered ${res.status}`);
}
