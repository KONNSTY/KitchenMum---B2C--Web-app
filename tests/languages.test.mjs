import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

const languages = ["id", "ja", "zh-CN", "fr", "es"];
const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const catalogs = languages.map(language => JSON.parse(read(`lib/i18n/${language}.json`)));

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
  for (const key of keys) assert.ok(catalogs.every(catalog => catalog[key]), key);
});

// Backend errors are passed as dynamic strings through t(error).
test("Photo and AI import errors are translated", () => {
  const messages = [
    "Der KI-Import ist für den Testbetrieb deaktiviert",
    "Der Fotoimport ist derzeit nicht verfügbar",
    "Der Fotoimport ist ausgelastet. Bitte versuche es gleich erneut",
    "Das Foto konnte für den Rezeptimport nicht freigegeben werden",
    "Das Foto zeigt kein erkennbares Essen, keine Zutaten und kein lesbares Rezept",
    "Ungültige Modellkonfiguration",
    "Das Modell für Plus ist noch nicht freigegeben",
    "Die Bildprüfung oder Rezepterkennung ist gerade nicht verfügbar",
    "Ungültige Bildanfrage",
    "Das Foto darf höchstens 4 MiB groß sein",
    "Das Foto wurde zu langsam übertragen",
    "Die Übertragung des Fotos wurde unterbrochen",
    "Das Foto hat zu viele Pixel",
    "Die Datei konnte nicht als gültiges Bild gelesen werden",
    "Bitte wähle ein einzelnes Bild mit mindestens 64 × 64 Pixeln"
  ];
  for (const message of messages) assert.ok(catalogs.every(catalog => catalog[message]), message);
});
