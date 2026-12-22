// Only use with a disposable local database and an intercepted mail transport.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const origin = "http://127.0.0.1:38934";
if (process.env.KITCHENMUM_QA_LOCAL !== "true") throw Error("Local QA environment required");
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({ baseURL: origin });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => new URL(route.request().url()).origin === origin
    ? route.continue() : route.abort());

  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    for (const slug of ["", "impressum", "datenschutz", "cookies", "agb", "login", "signup", "app", "app/import"]) {
      const response = await page.goto("/" + slug);
      assert.equal(response.status(), 200);
      if (!slug && width === 390) await page.getByText("Nur notwendige", { exact: true }).first().click();
      if (slug.startsWith("app")) await page.waitForURL("**/login");
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), slug);
    }
    for (const kind of ["withdrawal", "ordinary", "extraordinary"]) {
      const slug = kind === "withdrawal" ? "widerruf" : "kuendigung";
      await page.locator(`footer a[href="/${slug}"]`).click();
      const form = page.locator(".contract-form");
      await form.locator("[name=name]").fill("QA Beispiel");
      await form.locator("[name=email]").fill("qa@example.com");
      await form.locator("[name=contract]").fill("Plus 123");
      if (kind === "extraordinary") {
        await form.locator("select").selectOption(kind);
        await form.locator("[name=reason]").fill("Beispielgrund");
        await form.locator("[name=end]").fill("2027-02-01");
      }
      await form.locator("button").click();
      await page.getByText("Erklärung eingegangen").waitFor();
      const [file] = await Promise.all([page.waitForEvent("download"), page.getByText("Beleg speichern").click()]);
      const text = readFileSync(await file.path(), "utf8");
      assert(text.includes("UTC") && text.includes("Plus 123"));
      assert(text.includes({ withdrawal: "widerrufe", ordinary: "nächstmöglichen", extraordinary: "Beispielgrund" }[kind]));
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      console.log(width, kind, "passed");
      await page.goto("/");
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
