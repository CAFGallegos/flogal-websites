// With the identity flag off, nothing the server sends may name the company:
// not the page, not its inline data, not a header, not a generated file, not a bundle.
import { expect, test } from "@playwright/test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { request as httpRequest } from "node:http";
import { join } from "node:path";
import { pagePaths, siteKeys } from "./routes";

const NAME = /rrtl|r&r|r&amp;r/i;
const CREDENTIAL =
  /\bu\.?\s?s\.?\s?d\.?\s?o\.?\s?t(?!\p{L})|\b(?:d\.?\s?o\.?\s?t|m\.?\s?c)(?!\p{L})[\s#:.-]*(?:(?:número|numero|number|núm|num|no)(?!\p{L})[\s#:.-]*)?\d{3,}/iu;
const GENERATED = ["/robots.txt", "/sitemap.xml", "/theme.css", "/favicon.svg", "/nope", "/es/nope"];

/** Plain http, so that the Host header can be anything. */
function get(path: string, host = "localhost:3217", extra: Record<string, string> = {}) {
  return new Promise<{ status: number; headers: string; body: string }>((resolve, reject) => {
    const req = httpRequest({ host: "127.0.0.1", port: 3217, path, headers: { ...extra, host } }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => (body += chunk));
      res.on("end", () => resolve({ status: res.statusCode!, headers: JSON.stringify(res.rawHeaders), body }));
    });
    req.on("error", reject);
    req.end();
  });
}

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? files(full) : [full];
  });
}

// Only one draft can be previewed per server, and today there is one site.
test("the preview server covers every committed site", () => {
  expect(siteKeys).toEqual(["rrtl"]);
});

for (const siteKey of siteKeys) {
  test(`${siteKey}: no page, header or generated file names the company`, async () => {
    for (const path of [...pagePaths(siteKey), ...GENERATED]) {
      const res = await get(path);
      expect(res.status, path).toBe(path.includes("nope") ? 404 : 200);
      expect(res.body, path).not.toMatch(NAME);
      expect(res.headers, path).not.toMatch(NAME);
      expect(res.body, path).not.toMatch(CREDENTIAL);
      expect(res.body, path).not.toContain(String.fromCharCode(0x2014));
      expect(res.headers.toLowerCase(), path).toContain("noindex, nofollow");
      if (res.body.startsWith("<!DOCTYPE")) {
        expect(res.body, path).toContain("<title>[Employer] | ");
        expect(res.body, path).toContain('<span class="wordmark">[Employer]</span>');
        expect(res.body, path).not.toContain(" style=");
        expect(res.body, path).not.toContain("application/ld+json");
        expect(res.body, path).not.toContain('rel="canonical"');
      }
    }
  });
}

test("no page shows a contact detail from the config while the flag is off", async () => {
  const site = JSON.parse(readFileSync(join(process.cwd(), "sites", `${siteKeys[0]}.json`), "utf8")) as {
    contact: { phone: string; email: string; address: string };
  };
  const values = [site.contact.phone, site.contact.email, site.contact.address].filter((v) => !v.startsWith("["));
  expect(values.length, "the committed draft has a real contact value to look for").toBeGreaterThan(0);
  for (const path of pagePaths(siteKeys[0]!)) {
    const res = await get(path);
    for (const value of values) expect(res.body, `${path} ${value}`).not.toContain(value);
    expect(res.body, path).not.toMatch(/href="(tel|mailto):/);
  }
});

test("no logo file is served: the copy step brings only css and fonts", async () => {
  const logos = readdirSync(join(process.cwd(), "..", "shared", "logos"));
  expect(logos.length).toBeGreaterThan(0);
  for (const file of logos) expect((await get(`/shared/logos/${file}`)).status, file).toBe(404);
  expect((await get("/shared/logos")).status).toBe(404);
  expect(readdirSync(join(process.cwd(), "public", "shared")).sort()).toEqual(["css", "fonts"]);
});

test("nothing served as a static file names the company", () => {
  for (const file of [...files(".next/static"), ...files("public")]) {
    expect(readFileSync(file).toString("latin1"), file).not.toMatch(/rrtl/i);
  }
});

test("crawlers are shut out of the draft", async () => {
  expect((await get("/robots.txt")).body).toBe("User-agent: *\nDisallow: /\n");
  expect((await get("/sitemap.xml")).body).not.toContain("<url>");
});

test("an unknown host gets a bare 404 for every address, with no hint", async () => {
  for (const path of ["/", "/careers", "/theme.css", "/robots.txt", "/shared/css/tokens.css", "/nope"]) {
    const res = await get(path, "unknown.example.test");
    expect(res.status, path).toBe(404);
    expect(res.body, path).toBe("Not found");
  }
});

test("odd Host headers get nothing", async () => {
  for (const host of ["localhost.evil.test", "evil.test:3217", "localhost@evil.test"]) {
    expect((await get("/", host)).status, host).toBe(404);
  }
});

test("headers a visitor sends cannot choose a site, lift noindex or set the nonce", async () => {
  const spoofed = {
    "x-engine-site": "spoofed-site",
    "x-engine-indexable": "1",
    "x-engine-draft": "1",
    "x-nonce": "spoofednonce",
    "content-security-policy": "script-src 'nonce-spoofedpolicy'",
    "x-forwarded-host": "spoofed.example.test",
    "x-middleware-subrequest": "src/middleware:src/middleware:src/middleware:src/middleware:src/middleware",
  };
  for (const path of ["/", "/es/careers", "/robots.txt", "/sitemap.xml"]) {
    const res = await get(path, "localhost:3217", spoofed);
    expect(res.status, path).toBe(200);
    expect(res.headers.toLowerCase(), path).toContain("noindex, nofollow");
    expect(res.headers + res.body, path).not.toContain("spoofed");
    expect(res.body, path).not.toMatch(/DRAFT: not approved|BORRADOR: no aprobado/);
  }
  // Nor do they open an unknown host.
  const unknown = await get("/", "unknown.example.test", { ...spoofed, "x-forwarded-host": "localhost:3217" });
  expect(unknown.status).toBe(404);
  expect(unknown.body).toBe("Not found");
});
