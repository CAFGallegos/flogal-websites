// The form on a phone: quick to fill, comfortable to tap, and unable to send.
import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test("fills at a human pace in under a minute and sends nothing", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/careers?utm_source=indeed&utm_campaign=fall", { waitUntil: "networkidle" });

  const left: string[] = [];
  page.on("request", (r) => left.push(`${r.method()} ${r.url()}`));

  const started = Date.now();
  const pause = () => page.waitForTimeout(700); // looking for the next control
  const type = async (name: string, value: string) => {
    await page.locator(`[name="${name}"]`).tap();
    await page.keyboard.type(value, { delay: 200 });
    await pause();
  };

  await type("first_name", "Alejandro");
  await type("last_name", "Martinez");
  await type("mobile", "5550100100");
  await type("email", "alex@example.com");
  await type("city", "Fort Worth");
  await page.locator('input[name="cdl_a"][value="yes"]').tap();
  await pause();
  await type("years_class_a", "6");
  await page.locator('input[name="dump_experience"][value="no"]').tap();
  await pause();
  await page.locator('[name="earliest_start"]').fill("2027-01-04");
  await page.waitForTimeout(3000); // a date picker takes a few taps
  await page.locator('[name="how_heard"]').selectOption("referral");
  await pause();
  await page.locator('[name="sms_consent"]').tap();
  expect(Date.now() - started).toBeLessThan(60_000);

  // Enter must not submit anything either.
  await page.locator('[name="city"]').press("Enter");
  await page.waitForTimeout(500);
  expect(left).toEqual([]);
  expect(new URL(page.url()).search).toBe("?utm_source=indeed&utm_campaign=fall");
  await expect(page.locator('[name="first_name"]')).toHaveValue("Alejandro");
});

test("uses phone keyboards, 16px fields and 44px targets", async ({ page }) => {
  for (const path of ["/careers", "/es/careers"]) {
    await page.goto(path);
    await expect(page.locator('[name="mobile"]')).toHaveAttribute("type", "tel");
    await expect(page.locator('[name="email"]')).toHaveAttribute("type", "email");
    await expect(page.locator('[name="years_class_a"]')).toHaveAttribute("inputmode", "numeric");
    await expect(page.locator('[name="earliest_start"]')).toHaveAttribute("type", "date");

    const small = await page.evaluate(() => {
      const found: string[] = [];
      for (const el of document.querySelectorAll<HTMLElement>(".field input:not([type=radio]), .field select, .choice-row label, .consent")) {
        if (el.getBoundingClientRect().height < 43.5) found.push(`short ${el.className} ${el.getAttribute("name")}`);
        if (el.matches("input,select") && parseFloat(getComputedStyle(el).fontSize) < 16) found.push(`small text ${el.getAttribute("name")}`);
      }
      for (const el of document.querySelectorAll<HTMLElement>(".nav-brand,.nav-lang,.nav-toggle,.footer-col a")) {
        if (el.getBoundingClientRect().height < 43.5) found.push(`short ${el.className} ${el.textContent}`);
      }
      return found;
    });
    expect(small, path).toEqual([]);
  }
});

test("the honeypot is out of reach and out of sight", async ({ page }) => {
  await page.goto("/careers");
  const trap = page.locator('[name="website"]');
  await expect(trap).toHaveAttribute("tabindex", "-1");
  await expect(trap).toHaveAttribute("autocomplete", "off");
  expect((await trap.boundingBox())!.x).toBeLessThan(-1000);
});

test("has no submit control while intake is off", async ({ page }) => {
  await page.goto("/careers");
  await expect(page.locator("form button, form input[type=submit], form input[type=image]")).toHaveCount(0);
  await expect(page.locator(".apply-fallback")).toHaveText("Contact details are published when this site opens.");
});
