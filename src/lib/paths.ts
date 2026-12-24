// The site can be served from a sub-folder (e.g. GitHub Pages: /mindgames/).
const BASE = import.meta.env.BASE_URL // always ends with '/'

/** URL of a file in public/, e.g. asset('/openings.json'). */
export const asset = (path: string) => BASE + path.replace(/^\//, '')

/** Absolute link to an app route, for sharing and auth redirects. */
export const siteUrl = (route: string) => window.location.origin + BASE + route.replace(/^\//, '')
