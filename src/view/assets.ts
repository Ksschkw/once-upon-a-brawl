/** Files in public/, found from the game page and from the pages one folder down under /dev/. */
const ROOT = new URL(/\/dev(\/|$)/.test(location.pathname) ? '../' : './', location.href);
export const asset = (path: string) => new URL(path, ROOT).href;
export const page = asset;
