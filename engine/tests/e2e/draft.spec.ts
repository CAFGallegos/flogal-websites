// The preview draft view (ENGINE_SHOW_UNAPPROVED=1): unapproved copy is readable, every block of it
// is banded, and the identity gate still holds. Runs against its own server on a second port.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { pagePaths, siteKeys, WIDTHS } from "./routes";

const NAME = /rrtl|r&r|r&amp;r/i;
const paths = pagePaths(siteKeys[0]!, true);
const withCopy = paths.filter((p) => !/\/(privacy|sms-terms)$/.test(p));

test("every page with config copy carries the band, in its own language", async ({ page }) => {
  for (const path of withCopy) {
    await page.goto(path);
    const bands = page.locator(".draft-band");
    expect(await bands.count(), path).toBeGreaterThan(0);
    const label = path.startsWith("/es") ? "BORRADOR: no aprobado" : "DRAFT: not approved";
    await expect(bands.first(), path).toHaveText(new RegExp(label));
  }
});

test("the draft shows the draft wording, not the label, and the pages still say [Employer]", async ({ page }) => {
  await page.goto("/");
  const text = await page.locator("main").innerText();
  expect(text).toContain("Who we are, where we run and what we haul");
  expect(text).not.toContain("[LEGAL PENDING]");
  expect(await page.locator(".nav .wordmark").innerText()).toBe("[Employer]");
});

test("with the draft view on, nothing still names the company or shows a contact detail", async ({ page }) => {
  for (const path of paths) {
    const response = await page.goto(path);
    const html = await page.content();
    expect(html, path).not.toMatch(NAME);
    expect(html, path).not.toMatch(/mailto:|tel:/);
    expect(html, path).not.toContain("jobs@flogalhq.com");
    expect(JSON.stringify(await response!.allHeaders()).toLowerCase(), path).not.toMatch(NAME);
    expect((await response!.allHeaders())["x-robots-tag"], path).toBe("noindex, nofollow");
  }
});

test("robots, sitemap and metadata do not carry draft copy", async ({ page }) => {
  for (const path of ["/robots.txt", "/sitemap.xml"]) {
    const body = await (await page.request.get(path)).text();
    expect(body, path).not.toMatch(/DRAFT|Who we are|Driver careers/);
  }
});

test("the band reads at 4.5:1 and the draft pages have no sideways scroll", async ({ page }) => {
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of withCopy) {
      await page.goto(path);
      const check = await page.evaluate(() => {
        const rgb = (value: string) => value.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number);
        const lum = ([r, g, b]: number[]) => {
          const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
          return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!);
        };
        const ratios = [...document.querySelectorAll(".draft-band")].map((el) => {
          const style = getComputedStyle(el);
          const [a, b] = [lum(rgb(style.color)), lum(rgb(style.backgroundColor))];
          return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        });
        return { worst: Math.min(...ratios), over: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      expect(check.worst, `${path} at ${width}`).toBeGreaterThanOrEqual(4.5);
      expect(check.over, `${path} at ${width}`).toBeLessThanOrEqual(0);
    }
  }
});

test("the job page, which exists only in this view, leaves no empty grid cell at any width", async ({ page }) => {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/jobs/draft-position", "/es/jobs/draft-position"]) {
      await page.goto(path);
      const gaps = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>(".facts,.apply-grid,.choice-row")]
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

test("the default server has no job page, and the draft server has one", async ({ page, baseURL }) => {
  expect((await page.request.get("/jobs/draft-position")).status()).toBe(200);
  const other = await page.request.get(baseURL!.replace("3218", "3217") + "/jobs/draft-position");
  expect(other.status()).toBe(404);
});

for (const width of [390, 1440]) {
  test(`axe is clean on the draft pages at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["/", "/careers", "/jobs/draft-position", "/es/jobs/draft-position", "/contact", "/es", "/es/careers"]) {
      await page.goto(path, { waitUntil: "networkidle" });
      const result = await new AxeBuilder({ page }).analyze();
      expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`), path).toEqual([]);
    }
  });
}
