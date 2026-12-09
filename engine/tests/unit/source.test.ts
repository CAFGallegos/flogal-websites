// Rules about the files themselves, and the pieces that keep this folder off flogalhq.com.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { sitemapXml } from "@/lib/sitemap";
import { toPublicSite } from "@/sites/public";
import { clearedSite, fixtureSite } from "../fixtures/site";

const engine = fileURLToPath(new URL("../..", import.meta.url));

function files(path: string): string[] {
  const full = join(engine, path);
  if (statSync(full).isFile()) return [full];
  return readdirSync(full).flatMap((name) => files(join(path, name)));
}
const read = (file: string) => readFileSync(file, "utf8");

describe("source rules", () => {
  it("src/ never names a company or a carrier credential", () => {
    for (const file of files("src")) {
      expect(read(file), relative(engine, file)).not.toMatch(/rrtl|R&R|usdot/i);
      expect(read(file), relative(engine, file)).not.toMatch(/\bMC /);
    }
  });

  it("has no em dash anywhere we write", () => {
    const dash = String.fromCharCode(0x2014);
    const mine = ["src", "sites", "docs", "tests", "tools", "public/templates", "README.md"].flatMap(files);
    for (const file of mine) expect(read(file), relative(engine, file)).not.toContain(dash);
  });

  it("the app reads nothing outside engine/ at run time", () => {
    for (const file of files("src")) {
      expect(read(file), relative(engine, file)).not.toMatch(/node:fs|from "fs"|\.\.\/\.\.\/\.\.\/|\.\.\/shared/);
    }
  });

  it("the root .vercelignore keeps engine/ off flogalhq.com, and engine/ has its own", () => {
    expect(read(join(engine, "../.vercelignore")).split(/\r?\n/)).toContain("engine/");
    expect(existsSync(join(engine, ".vercelignore"))).toBe(true);
    expect(read(join(engine, ".vercelignore"))).not.toMatch(/^(src|sites|public|tests|tools)\/?$/m);
  });
});

describe("sitemap", () => {
  it("is empty unless the site may be indexed", () => {
    expect(sitemapXml(toPublicSite(fixtureSite()), true)).not.toContain("<url>");
    expect(sitemapXml(toPublicSite(clearedSite()), false)).not.toContain("<url>");
  });

  it("lists both languages on the canonical host", () => {
    const xml = sitemapXml(toPublicSite(clearedSite()), true);
    for (const path of ["/", "/es", "/careers", "/es/careers", "/jobs/class-a-driver"]) {
      expect(xml).toContain(`<loc>https://jobs.quarrylane.test${path}</loc>`);
    }
  });
});
