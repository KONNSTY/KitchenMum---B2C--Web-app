import { test } from "node:test";
import assert from "node:assert/strict";
import { recipeImageSource, recipeSourceLink } from "../lib/recipe-media.ts";

test("unsupported and malformed stored images fall back without a render crash", () => {
  for (const value of ["", "https:", "https://example.com/image.jpg",
    "https://images.unsplash.com.evil.example/a", "https://user:pass@images.unsplash.com/a",
    "http://images.unsplash.com/a", "javascript:alert(1)", "data:image/svg+xml;base64,AAAA",
    "data:image/webp;base64," + "A".repeat(45_000)]) {
    assert.equal(recipeImageSource(value), "/recipe-placeholder.svg", value.slice(0, 80));
  }
  assert.equal(recipeImageSource("https://images.unsplash.com/a?w=240"), "https://images.unsplash.com/a?w=240");
  assert.equal(recipeImageSource("data:image/webp;base64,UklGRg=="), "data:image/webp;base64,UklGRg==");
});

test("only external web links are exposed as recipe sources", () => {
  for (const value of ["", "javascript:alert(1)", "data:text/html;base64,AAAA", "//example.com",
    "https://secret:password@example.com", "https:"]) {
    assert.equal(recipeSourceLink(value), null, value);
  }
  assert.equal(recipeSourceLink("https://www.instagram.com/reel/123/"), "https://www.instagram.com/reel/123/");
});
