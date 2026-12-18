import { isMeasurementId } from "@/lib/analytics";
import { SOCIAL_LOGINS, type SocialLogin } from "@/lib/social";

/** Thinking levels Google takes for a model call. */
const THINKING_LEVELS = new Set(["minimal", "low", "medium", "high", "xhigh"]);

/** Settings are read when used, so tests can change them. */
export const env = {
  get appUrl() { return (process.env.APP_URL ?? "http://localhost:3040").replace(/\/$/, ""); },
  /** Search engines may list the site. Off until the public address is live. */
  get allowIndexing() { return process.env.ALLOW_INDEXING === "1"; },
  get secret() {
    const value = process.env.APP_SECRET;
    if (value && value.length >= 32) return value;
    if (process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build") throw new Error("APP_SECRET must be set to at least 32 characters");
    return "development-only-secret-not-for-production";
  },
  get falKey() { return process.env.FAL_KEY ?? ""; },
  get geminiKey() { return process.env.GEMINI_API_KEY ?? ""; },
  get planningModel() { return process.env.GEMINI_PLANNING_MODEL ?? "gemini-4-hydrogen"; },
  /** How hard the planning model thinks. Google's default is its deepest, which made a plan take over a minute. "default" leaves it to Google. */
  get planningThinking() { const level = (process.env.GEMINI_PLANNING_THINKING ?? "low").trim().toLowerCase(); return THINKING_LEVELS.has(level) ? level : ""; },
  get embeddingModel() { return process.env.GEMINI_EMBEDDING_MODEL ?? "gemini-embedding-001"; },
  get writingModel() { return process.env.GEMINI_WRITING_MODEL ?? "gemini-3.5-flash-lite"; },
  /** Sample output, so the product can be tried before a provider key is added. */
  get sandbox() { return process.env.SANDBOX === "1"; },
  /** When set, sign-up needs this code. */
  get inviteCode() { return process.env.INVITE_CODE ?? ""; },
  /** Google sign-in, from an OAuth client in Google Cloud. Both halves are needed. */
  get googleClientId() { return process.env.GOOGLE_CLIENT_ID ?? ""; },
  get googleClientSecret() { return process.env.GOOGLE_CLIENT_SECRET ?? ""; },
  get hasGoogle() { return this.googleClientId !== "" && this.googleClientSecret !== ""; },
  /** GitHub sign-in, from an OAuth app in GitHub's developer settings. Both halves are needed. */
  get githubClientId() { return process.env.GITHUB_CLIENT_ID ?? ""; },
  get githubClientSecret() { return process.env.GITHUB_CLIENT_SECRET ?? ""; },
  get hasGithub() { return this.githubClientId !== "" && this.githubClientSecret !== ""; },
  /** Sign in with Apple, from a Services ID and a key in Apple Developer. All four are needed. */
  get appleClientId() { return process.env.APPLE_CLIENT_ID ?? ""; },
  get appleTeamId() { return process.env.APPLE_TEAM_ID ?? ""; },
  get appleKeyId() { return process.env.APPLE_KEY_ID ?? ""; },
  /** The .p8 key: the whole file, or just the base64 between its first and last lines. */
  get applePrivateKey() { return process.env.APPLE_PRIVATE_KEY ?? ""; },
  get hasApple() { return [this.appleClientId, this.appleTeamId, this.appleKeyId, this.applePrivateKey].every((value) => value !== ""); },
  /** The sign-in buttons to show besides email. */
  get socialLogins(): SocialLogin[] { return SOCIAL_LOGINS.filter((name) => ({ google: this.hasGoogle, github: this.hasGithub, apple: this.hasApple })[name]); },
  /** Needed to join with one of ADMIN_EMAILS, so a guest cannot claim the owner's address. */
  get ownerCode() { return process.env.OWNER_CODE ?? ""; },
  get adminEmails() { return (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean); },
  get razorpayKeyId() { return process.env.RAZORPAY_KEY_ID ?? ""; },
  get razorpaySecret() { return process.env.RAZORPAY_KEY_SECRET ?? ""; },
  get razorpayWebhookSecret() { return process.env.RAZORPAY_WEBHOOK_SECRET ?? ""; },
  /** Where password reset emails are sent from: an n8n webhook. */
  get mailWebhookUrl() { return process.env.MAIL_WEBHOOK_URL ?? ""; },
  get mailToken() { return process.env.MAIL_TOKEN ?? ""; },
  /** Google Analytics 4. Loaded only for visitors who say yes. Anything that is not a G- ID turns it off. */
  /** Google Search Console HTML-tag token, so the site can be verified without DNS access. */
  get googleSiteVerification() { return (process.env.GOOGLE_SITE_VERIFICATION ?? "").trim(); },
  /** IndexNow key: the same text is served at /<key>.txt so Bing and others accept our pings. */
  get indexNowKey() { const key = (process.env.INDEXNOW_KEY ?? "").trim(); return /^[a-zA-Z0-9-]{8,128}$/.test(key) ? key : ""; },
  get gaMeasurementId() { const id = (process.env.GA_MEASUREMENT_ID ?? "").trim(); return isMeasurementId(id) ? id : ""; },
  /** Shown on the legal and contact pages. The phone is left out until it is set. */
  get contactEmail() { return process.env.CONTACT_EMAIL ?? ""; },
  get contactPhone() { return (process.env.CONTACT_PHONE ?? "").trim(); },
  get legalName() { return process.env.LEGAL_NAME ?? ""; },
  get reportToken() { return process.env.REPORT_TOKEN ?? ""; },
  get assetsDir() { return process.env.ASSETS_DIR ?? ".data/assets"; },
  /** Refuse new work when the disk has less than this free. */
  get minFreeGb() { return Number(process.env.MIN_FREE_GB ?? 3); },
  /** Refuse new work when stored files pass this. */
  get assetCapGb() { return Number(process.env.ASSET_CAP_GB ?? 8); },
};
