import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { pagePaths, siteKeys, WIDTHS } from "./routes";

const paths = pagePaths(siteKeys[0]!);

/** Records anything the CSP blocked, any script error and any request that leaves this server. */
async function watch(page: Page) {
  const problems: string[] = [];
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => console.error(`CSP ${e.violatedDirective} ${e.blockedURI}`));
  });
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (url.protocol !== "data:" && url.host !== "localhost:3217") problems.push(`off-site request ${r.url()}`);
  });
  return problems;
}

test("no CSP violation, script error or off-site request on any page", async ({ page }) => {
  const problems = await watch(page);
  for (const path of paths) {
    await page.goto(path, { waitUntil: "networkidle" });
    expect(problems, path).toEqual([]);
  }
});

test("the brand font loads and the accent comes from the site", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  expect(await page.evaluate(() => document.fonts.check("700 16px Satoshi"))).toBe(true);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim())).toBe("#0A72CF");
});

for (const width of [390, 1440]) {
  test(`axe is clean on the main routes at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["/", "/careers", "/contact", "/privacy", "/sms-terms", "/es", "/es/careers", "/es/privacy", "/es/sms-terms", "/nope"]) {
      await page.goto(path, { waitUntil: "networkidle" });
      const result = await new AxeBuilder({ page }).analyze();
      expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`), path).toEqual([]);
    }
  });
}

test("no sideways scroll at any width, and the header stays one 64px bar", async ({ page }) => {
  for (const width of [320, ...WIDTHS]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of paths) {
      await page.goto(path);
      const sizes = await page.evaluate(() => ({
        over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        bar: document.querySelector(".nav-inner")!.getBoundingClientRect(),
        wide: document.querySelector(".nav-inner")!.scrollWidth,
      }));
      expect(sizes.over, `${path} at ${width}`).toBeLessThanOrEqual(0);
      expect(sizes.wide, `${path} header at ${width}`).toBeLessThanOrEqual(width);
      expect(sizes.bar.height, `${path} header height at ${width}`).toBe(64);
    }
  }
});

test("without a photo the hero is one column sized by its words", async ({ page }) => {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.locator(".hero-photo-layer, .hero-bg, .hero img, .hero-caption")).toHaveCount(0);
    const box = await page.evaluate(() => {
      const zone = document.querySelector(".hero-copy-zone")!.getBoundingClientRect();
      const inner = document.querySelector(".hero-inner")!.getBoundingClientRect();
      const copy = document.querySelector(".hero-copy")!;
      return {
        extra: Math.round(zone.height - inner.height),
        zone: Math.round(zone.height),
        measure: Math.round(copy.getBoundingClientRect().width),
        columns: getComputedStyle(document.querySelector(".hero-copy-zone")!).gridTemplateColumns,
        left: Math.round(copy.getBoundingClientRect().left),
        container: Math.round(document.querySelector(".tri-band")!.getBoundingClientRect().left),
      };
    });
    expect(box.extra, `${width}: nothing reserved beyond the words`).toBe(0);
    expect(box.zone, `${width}: band height comes from content`).toBeLessThan(width >= 861 ? 520 : 480);
    expect(box.measure, `${width}: measure kept`).toBeLessThanOrEqual(640);
    expect(box.columns, `${width}: one column`).toBe("none");
  }
});

test("no card grid leaves an empty cell", async ({ page }) => {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/", "/careers", "/contact"]) {
      await page.goto(path);
      const gaps = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>(".tri-band,.proof-grid,.svc-grid,.growth-grid,.cards,.facts,.apply-grid,.choice-row")]
          .filter((grid) => {
            const columns = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
            const items = [...grid.children] as HTMLElement[];
            const full = items.filter((i) => i.getBoundingClientRect().width > grid.clientWidth * 0.9 && columns > 1).length;
            return (items.length - full) % columns !== 0;
          })
          .map((grid) => grid.className),
      );
      expect(gaps, `${path} at ${width}`).toEqual([]);
    }
  }
});

test("every page has a visible way home and a language switch", async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of [...paths, "/nope"]) {
      await page.goto(path);
      await expect(page.locator(".nav-brand"), path).toBeVisible();
      await expect(page.locator(".nav-lang"), path).toBeVisible();
    }
  }
  await page.goto("/careers?utm_source=indeed");
  await page.locator(".nav-lang").click();
  await expect(page).toHaveURL("/es/careers?utm_source=indeed&lp=%2Fcareers");
});

test("keyboard: every stop shows a focus ring, and the phone menu opens and closes", async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/", "/careers", "/contact", "/sms-terms", "/es/privacy"]) {
      await page.goto(path, { waitUntil: "networkidle" });
      const seen: string[] = [];
      for (let i = 0; i < 80; i++) {
        await page.keyboard.press("Tab");
        const stop = await page.evaluate(() => {
          const el = document.activeElement as HTMLElement | null;
          if (!el || el === document.body) return null;
          const style = getComputedStyle(el);
          const box = el.getBoundingClientRect();
          const ring = (style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2) || style.boxShadow !== "none";
          return { name: `${el.tagName} ${el.className} ${el.getAttribute("name") ?? ""} ${el.textContent?.slice(0, 20)}`, ring, shown: box.width > 1 && box.right > 0 };
        });
        if (!stop) break;
        seen.push(stop.name);
        expect(stop.shown, `${path} at ${width}: focus went to something off screen: ${stop.name}`).toBe(true);
        expect(stop.ring, `${path} at ${width}: no focus ring on ${stop.name}`).toBe(true);
      }
      expect(seen.length, `${path} at ${width}`).toBeGreaterThan(5);
    }
  }

  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/", { waitUntil: "networkidle" });
  const toggle = page.locator(".nav-toggle");
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#mobileNav")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#mobileNav")).toBeHidden();
  await expect(toggle).toBeFocused();
});
