/** Ways to sign in besides email, in the order the buttons are shown. */
export const SOCIAL_LOGINS = ["google", "github", "apple"] as const;
export type SocialLogin = (typeof SOCIAL_LOGINS)[number];

export const SOCIAL_NAMES: Record<SocialLogin, string> = { google: "Google", github: "GitHub", apple: "Apple" };
