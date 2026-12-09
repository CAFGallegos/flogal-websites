import { describe, expect, it } from "vitest";
import { normalizeHost, resolveHost, type TenancyEnv } from "@/tenancy/resolve";
import type { DomainMap } from "@/sites/schema";

const domains: DomainMap = {
  "jobs.quarrylane.test": { site: "zztest", kind: "canonical" },
  "www.quarrylane.test": { site: "zztest", kind: "alias" },
  "careers.second.test": { site: "second", kind: "canonical" },
};
const siteKeys = ["zztest", "second"];
const resolve = (host: string | null, env: TenancyEnv = {}) => resolveHost(host, domains, siteKeys, env);
const unknown = { kind: "unknown" };

describe("normalizeHost", () => {
  it.each([
    ["Jobs.QuarryLane.TEST", "jobs.quarrylane.test"],
    ["jobs.quarrylane.test:443", "jobs.quarrylane.test"],
    ["jobs.quarrylane.test.", "jobs.quarrylane.test"],
    ["jobs.quarrylane.test.:8080", "jobs.quarrylane.test"],
    ["localhost:3000", "localhost"],
    ["[::1]:3000", "[::1]"],
    ["[::1]", "[::1]"],
  ])("%s -> %s", (input, expected) => expect(normalizeHost(input)).toBe(expected));

  it.each(["", " ", "a b.test", "a.test/path", "a.test@evil.test", "a.test, b.test", "a.test:x", "[::1", "[::1]x", "a..test", ".test", "jobs.quarrylane.test.."])(
    "refuses %j",
    (input) => expect(normalizeHost(input)).toBeNull(),
  );
});

describe("resolveHost", () => {
  it("serves each canonical host its own site", () => {
    expect(resolve("JOBS.quarrylane.test:443")).toEqual({ kind: "site", site: "zztest", preview: false });
    expect(resolve("careers.second.test")).toEqual({ kind: "site", site: "second", preview: false });
  });

  it("redirects an alias to the canonical host from the map, with no loop", () => {
    const first = resolve("www.quarrylane.test");
    expect(first).toEqual({ kind: "redirect", host: "jobs.quarrylane.test", site: "zztest" });
    expect(resolve((first as { host: string }).host)).toMatchObject({ kind: "site" });
  });

  it("gives nothing to an unknown or missing host", () => {
    expect(resolve("other.test")).toEqual(unknown);
    expect(resolve(null)).toEqual(unknown);
    expect(resolve("jobs.quarrylane.test.evil.test")).toEqual(unknown);
  });

  it("never reads object prototype keys as hosts or sites", () => {
    for (const host of ["constructor", "tostring", "__proto__", "hasownproperty"]) expect(resolve(host)).toEqual(unknown);
    expect(resolve("x.test", { ENGINE_PREVIEW_SITE: "constructor", VERCEL_ENV: "preview" })).toEqual(unknown);
  });
});

describe("preview fallback", () => {
  const preview = { kind: "site", site: "zztest", preview: true };
  const env = { ENGINE_PREVIEW_SITE: "zztest" };

  it("runs on Vercel preview and development", () => {
    expect(resolve("x-git-main.vercel.app", { ...env, VERCEL_ENV: "preview" })).toEqual(preview);
    expect(resolve("localhost:3000", { ...env, VERCEL_ENV: "development" })).toEqual(preview);
  });

  it("runs in production only while the project has no custom domain", () => {
    expect(
      resolve("flogal-sites.vercel.app", { ...env, VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "flogal-sites.vercel.app" }),
    ).toEqual(preview);
  });

  it("is ignored in production once a custom domain exists", () => {
    const production = { ...env, VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "quarrylane.test" };
    expect(resolve("flogal-sites.vercel.app", production)).toEqual(unknown);
    expect(resolve("unknown.test", production)).toEqual(unknown);
    expect(resolve("jobs.quarrylane.test", production)).toEqual({ kind: "site", site: "zztest", preview: false });
  });

  it("fails closed when Vercel does not say where it is running", () => {
    expect(resolve("flogal-sites.vercel.app", { ...env, VERCEL_ENV: "production" })).toEqual(unknown);
    expect(resolve("anything.test", env)).toEqual(unknown);
    expect(resolve("localhost:3000", { ...env, VERCEL: "1" })).toEqual(unknown);
    for (const host of ["localhost:3000", "127.0.0.1:3000", "[::1]:3000"]) expect(resolve(host, env)).toEqual(preview);
  });

  it("does nothing without the variable or with an unknown site", () => {
    expect(resolve("localhost", {})).toEqual(unknown);
    expect(resolve("localhost", { ENGINE_PREVIEW_SITE: "nobody" })).toEqual(unknown);
  });
});
