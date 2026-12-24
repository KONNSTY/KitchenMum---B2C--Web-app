import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

const languages = ["id", "ja", "zh-CN", "fr", "es"];
const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const catalogs = languages.map(language => JSON.parse(read(`lib/i18n/${language}.json`)));
const english = { ...JSON.parse(read("lib/i18n/en-additional.json")), ...JSON.parse(read("lib/i18n/en.json")) };

test("All catalogs contain the same messages and preserve dynamic values", () => {
  const keys = Object.keys(catalogs[0]).sort();
  for (const catalog of catalogs) {
    assert.deepEqual(Object.keys(catalog).sort(), keys);
    for (const [source, translation] of Object.entries(catalog)) {
      assert.ok(translation.trim(), source);
      for (const token of ["XXX", "km-language", "__Host-kitchenmum-pilot", "KitchenMum"]) {
        assert.equal(translation.split(token).length, source.split(token).length, source);
      }
    }
  }
});

test("Literal UI messages and stored recipe categories are translated", () => {
  const keys = new Set(["Brot", "Kuchen", "Onepot", "Vom Blech", "Sonstige"]);
  for (const dir of ["app", "components", "lib/services"]) {
    for (const file of readdirSync(new URL("../" + dir, import.meta.url), { recursive: true })) {
      if (!/\.tsx?$/.test(file)) continue;
      for (const [, literal] of read(dir + "/" + file).matchAll(/\bt\(("(?:[^"\\]|\\.)*")\)/g)) {
        keys.add(JSON.parse(literal).trim().replace(/\s+/g, " "));
      }
    }
  }
  for (const key of keys) assert.ok([...catalogs, english].every(catalog => catalog[key]), key);
});

test("Plus terms and all locales use the current checkout prices", async () => {
  const billing = await import("../lib/billing.ts");
  const terms = read("lib/legal/terms.ts");
  assert.ok(/text: PLUS_TERMS_NOTICE\b/.test(terms), "terms must reuse the checkout pricing copy");
  const normalizePrice = value => value.replace(/\s/g, "").replace(/\./g, ",");
  const intro = normalizePrice(billing.PLUS_INTRO_PRICE);
  const renewal = normalizePrice(billing.PLUS_RENEWAL_PRICE);
  for (const text of [billing.PLUS_TERMS_NOTICE, ...[...catalogs, english].map(catalog => catalog[billing.PLUS_TERMS_NOTICE])]) {
    assert.equal(typeof text, "string");
    const prices = normalizePrice(text);
    assert.deepEqual(prices.match(/\d+,\d{2}€/g), [intro, renewal]);
  }
  assert.ok(normalizePrice(billing.PLUS_RENEWAL_NOTICE).includes(renewal));
});
