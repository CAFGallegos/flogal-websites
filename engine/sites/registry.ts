// One line per company site. Config files live next to this one, outside src/,
// so that no company name can enter the source tree.
import domains from "./domains.json";
import rrtl from "./rrtl.json";

export const siteSources = { rrtl };
export const domainSource: Record<string, unknown> = domains;
