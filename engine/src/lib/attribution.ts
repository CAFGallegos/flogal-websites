// Where an applicant came from, carried through internal links in the URL.
// No cookie, no browser storage, no client script.
export const ATTRIBUTION_KEYS = [
  "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid", "ref",
] as const;
type Key = (typeof ATTRIBUTION_KEYS)[number];

export interface Attribution {
  values: Partial<Record<Key, string>>;
  landingPath: string | null;
}

export type SearchParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const clean = (v: string) => v.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 200);
const LOCAL_PATH = /^\/(?!\/)[A-Za-z0-9._\-/]{0,200}$/;

export function readAttribution(params: SearchParams, currentPath: string): Attribution {
  const values: Attribution["values"] = {};
  for (const key of ATTRIBUTION_KEYS) {
    const value = clean(first(params[key]) ?? "");
    if (value) values[key] = value;
  }
  const landed = first(params.lp);
  const carried = Object.keys(values).length > 0 && landed && LOCAL_PATH.test(landed);
  return { values, landingPath: carried ? landed : currentPath };
}

export function withAttribution(href: string, attribution: Attribution): string {
  if (Object.keys(attribution.values).length === 0) return href;
  const [path, hash] = href.split("#");
  const query = new URLSearchParams();
  for (const key of ATTRIBUTION_KEYS) {
    const value = attribution.values[key];
    if (value) query.set(key, value);
  }
  if (attribution.landingPath) query.set("lp", attribution.landingPath);
  return `${path}?${query}${hash ? `#${hash}` : ""}`;
}
