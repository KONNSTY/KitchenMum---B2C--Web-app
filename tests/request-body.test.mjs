import assert from "node:assert/strict";
import { test } from "node:test";
import { readBoundedBody } from "../lib/server/request-body.ts";

function streamRequest(chunks, headers = {}) {
  return new Request("http://localhost/api/test", {
    method: "POST", headers, duplex: "half",
    body: new ReadableStream({ start(controller) {
      for (const chunk of chunks) controller.enqueue(Buffer.from(chunk));
      controller.close();
    } }),
  });
}

test("stream limit counts actual bytes, not characters or Content-Length", async () => {
  await assert.rejects(readBoundedBody(streamRequest(["é", "é"], { "content-length": "1" }), 3), { status: 413 });
  await assert.rejects(readBoundedBody(streamRequest(["123", "4"]), 3), { status: 413 });
  await assert.rejects(readBoundedBody(streamRequest(["1"], { "content-length": "4" }), 3), { status: 413 });
});

test("exact-size signed body is preserved byte for byte", async () => {
  const raw = Buffer.from('{"message":"café"}\n');
  const request = streamRequest([raw.subarray(0, 6), raw.subarray(6)]);
  assert.deepEqual(await readBoundedBody(request, raw.length), raw);
});

test("body reader cancels a stalled upload", async () => {
  let cancelled = false;
  const request = new Request("http://localhost/api/test", {
    method: "POST", duplex: "half",
    body: new ReadableStream({ cancel() { cancelled = true; } }),
  });
  await assert.rejects(readBoundedBody(request, 100, 20), { status: 408 });
  assert.equal(cancelled, true);
});
