import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import { AppError } from "./errors";

const blocked = new net.BlockList();
for (const [range, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4]] as const) blocked.addSubnet(range, bits, "ipv4");
// Only 2000::/3 is public IPv6; these parts of it embed or tunnel other addresses.
for (const [range, bits] of [["2001::", 32], ["2001:db8::", 32], ["2002::", 16]] as const) blocked.addSubnet(range, bits, "ipv6");
const globalV6 = new net.BlockList();
globalV6.addSubnet("2000::", 3, "ipv6");

export function isPublicAddress(ip: string): boolean {
  if (net.isIPv4(ip)) return !blocked.check(ip, "ipv4");
  return net.isIPv6(ip) && globalV6.check(ip, "ipv6") && !blocked.check(ip, "ipv6");
}

/** The address is checked at the moment of connecting, so a name cannot change between check and use. */
const guardedLookup: net.LookupFunction = (host, options, done) => {
  dns.lookup(host, { ...options, all: true }, (error, found) => {
    if (error) return done(error, "");
    const addresses = found as dns.LookupAddress[];
    if (addresses.length === 0 || addresses.some((a) => !isPublicAddress(a.address))) return done(Object.assign(new Error("Address not allowed"), { code: "EBLOCKED" }), "");
    if (options.all) return (done as unknown as (e: null, a: dns.LookupAddress[]) => void)(null, addresses);
    return done(null, addresses[0]!.address, addresses[0]!.family);
  });
};

export interface FetchedFile { bytes: Buffer; mime: string; url: string }

/** Refuses anything but an ordinary public web address. */
function publicUrl(address: string): URL {
  let url: URL;
  try { url = new URL(address); } catch { throw new AppError("INVALID", "That web address is not valid"); }
  const isWeb = url.protocol === "https:" || url.protocol === "http:";
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (!isWeb || url.username || url.password || (url.port && !["80", "443"].includes(url.port)) || (net.isIP(host) && !isPublicAddress(host))) throw new AppError("INVALID", "That web address cannot be opened");
  return url;
}

/** Whether an address may be sent to: public, and https so what we send cannot be read on the way. */
export function assertPostable(address: string): void {
  if (publicUrl(address).protocol !== "https:") throw new AppError("INVALID", "The address must start with https://");
}

const MAX_ANSWER = 8 * 1024;

/** POSTs JSON to a public https address. Never follows a redirect. Gives back the status and the start of the answer. */
export function safePost(address: string, json: string, opts: { timeoutMs: number; headers?: Record<string, string> }): Promise<{ status: number; text: string }> {
  assertPostable(address);
  return new Promise((resolve, reject) => {
    const fail = () => reject(new AppError("UPSTREAM", "That address could not be reached"));
    const req = https.request(new URL(address), { method: "POST", lookup: guardedLookup, signal: AbortSignal.timeout(opts.timeoutMs), headers: { ...opts.headers, "Content-Type": "application/json", "Content-Length": Buffer.byteLength(json), "User-Agent": "UCIStudio/1.0" } }, (res) => {
      const chunks: Buffer[] = [];
      let size = 0;
      res.on("data", (chunk: Buffer) => { if (size < MAX_ANSWER) chunks.push(chunk); size += chunk.length; if (size > 50 * MAX_ANSWER) req.destroy(); });
      res.on("end", () => resolve({ status: res.statusCode ?? 0, text: Buffer.concat(chunks).toString("utf8").slice(0, MAX_ANSWER) }));
      res.on("error", fail);
    });
    req.on("error", fail);
    req.end(json);
  });
}

/** GETs a public http(s) address. Private and internal addresses are refused, including after a redirect. */
export async function safeGet(address: string, opts: { maxBytes: number; timeoutMs: number; redirects?: number }): Promise<FetchedFile> {
  const url = publicUrl(address);
  const result = await once(url, opts.maxBytes, opts.timeoutMs);
  if (!("location" in result)) return result;
  const redirects = opts.redirects ?? 3;
  if (redirects === 0) throw new AppError("UPSTREAM", "That website redirects too many times");
  return safeGet(new URL(result.location, url).toString(), { ...opts, redirects: redirects - 1 });
}

function once(url: URL, maxBytes: number, timeoutMs: number): Promise<FetchedFile | { location: string }> {
  return new Promise((resolve, reject) => {
    const fail = (message: string) => reject(new AppError("UPSTREAM", message));
    const get = url.protocol === "https:" ? https.get : http.get;
    const req = get(url, { lookup: guardedLookup, signal: AbortSignal.timeout(timeoutMs), headers: { "User-Agent": "Mozilla/5.0 (compatible; UCIStudio/1.0)", Accept: "*/*" } }, (res) => {
      const status = res.statusCode ?? 0;
      if (status >= 300 && status < 400 && res.headers.location) { res.resume(); return resolve({ location: res.headers.location }); }
      if (status !== 200) { res.resume(); return fail(`The site answered with error ${status}`); }
      const chunks: Buffer[] = [];
      let size = 0;
      res.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > maxBytes) { req.destroy(); return fail("That file is too large"); }
        chunks.push(chunk);
      });
      res.on("end", () => resolve({ bytes: Buffer.concat(chunks), mime: (res.headers["content-type"] ?? "").split(";")[0]!.trim().toLowerCase(), url: url.toString() }));
      res.on("error", () => fail("The connection broke while reading"));
    });
    req.on("error", () => fail("That address could not be reached"));
  });
}
