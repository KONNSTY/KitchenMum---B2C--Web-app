import assert from "node:assert/strict";
import { test } from "node:test";
import { creditRefreshDelay } from "../lib/billing.ts";

test("weekly/period reset refresh waits until the earliest valid reset", () => {
  const now = Date.parse("2026-12-22T00:00:00Z");
  assert.equal(creditRefreshDelay({weeklyReset: "2026-12-28T00:00:00Z", periodEnd: "2026-12-23T00:00:00Z"}, now), 86_401_000);
  assert.equal(creditRefreshDelay({weeklyReset: "2026-12-22T00:00:00Z", periodEnd: null}, now), 30_000);
});

test("older API or invalid reset cannot cause a zero-delay request loop", () => {
  assert.equal(creditRefreshDelay({dailyReset: "2026-12-23T00:00:00Z", periodEnd: null}), 60_000);
  assert.equal(creditRefreshDelay({weeklyReset: "invalid", periodEnd: null}), 60_000);
});
