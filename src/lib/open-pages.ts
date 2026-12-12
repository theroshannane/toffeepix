/** Studio pages a visitor may open without an account, as on Higgsfield: everything that makes things. */
export const OPEN_PAGES = /^\/(create|motion|film|sound|designs|objects|worlds|copilot|marketing|workflows|agents|templates|characters|characters\/new|products|looks)$/;

/** Every page inside the studio. The ones not open above hold someone's own work. */
export const STUDIO_PAGES = /^\/(home|create|motion|film|sound|designs|objects|worlds|copilot|marketing|workflows|agents|templates|characters|products|looks|projects|library|billing|settings|team|memory|developers|runs|plans|admin)(\/|$)/;

/** Where a visitor goes when they open a page that is someone's own. */
export const doorFor = (path: string): string => (path === "/home" ? "/" : `/sign-in?next=${encodeURIComponent(path)}`);
