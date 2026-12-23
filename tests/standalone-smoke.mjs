import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, rm } from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";

const root = fileURLToPath(new URL("../", import.meta.url));

async function freePort() {
  const listener = net.createServer();
  await new Promise((resolve, reject) => {
    listener.once("error", reject);
    listener.listen(0, "127.0.0.1", resolve);
  });
  const { port } = listener.address();
  await new Promise((resolve, reject) => listener.close(error => error ? reject(error) : resolve()));
  return port;
}

const release = await mkdtemp(join(os.tmpdir(), "kitchenmum-standalone-"));
let server;
let logs = "";
let exited = false;
try {
  // Start the artifact outside the checkout: missing traced dependencies must fail
  // instead of resolving from the source checkout's node_modules.
  await cp(join(root, ".next/standalone"), release, { recursive: true, verbatimSymlinks: true });
  await mkdir(join(release, ".next"), { recursive: true });
  await cp(join(root, ".next/static"), join(release, ".next/static"), { recursive: true });
  await cp(join(root, "public"), join(release, "public"), { recursive: true });
  const port = await freePort();
  server = spawn(process.execPath, ["server.js"], {
    cwd: release,
    env: { ...process.env, HOSTNAME: "127.0.0.1", PORT: String(port), NODE_ENV: "production",
      NEXT_TELEMETRY_DISABLED: "1", KITCHENMUM_API_URL: "", OPENROUTER_API_KEY: "" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  for (const stream of [server.stdout, server.stderr]) {
    stream.on("data", chunk => { logs = (logs + chunk.toString()).slice(-4000); });
  }
  server.on("exit", () => { exited = true; });
  server.on("error", error => { logs += String(error); exited = true; });
  const origin = `http://127.0.0.1:${port}`;
  async function get(path) {
    return fetch(origin + path, { signal: AbortSignal.timeout(3000), redirect: "manual" });
  }
  let home;
  for (let attempt = 0; attempt < 30 && !exited; attempt++) {
    try {
      home = await get("/");
      break;
    } catch { await sleep(500); }
  }
  assert.equal(home?.status, 200, "standalone homepage did not start");
  assert.ok(home.headers.get("content-security-policy")?.includes("frame-ancestors 'none'"));
  const html = await home.text();
  const asset = html.match(/(?:src|href)="(\/_next\/static\/[^"]+)"/)?.[1];
  assert.ok(asset, "no build asset found");
  assert.equal((await get(asset)).status, 200, "standalone static assets missing");
  const placeholder = await get("/recipe-placeholder.svg");
  assert.equal(placeholder.status, 200, "recipe fallback asset missing");
  assert.ok(placeholder.headers.get("content-type")?.startsWith("image/svg+xml"));
  for (const path of ["/login", "/signup", "/hilfe", "/kuendigung", "/widerruf"]) {
    assert.equal((await get(path)).status, 200, path);
  }
  const unauthorized = await get("/api/v1/profile");
  assert.equal(unauthorized.status, 401);
  assert.equal((await get("/api/v1/unknown")).status, 404);
  console.log("Standalone server, static assets, public routes, security headers and auth gate passed");
} catch (error) {
  console.error(logs);
  throw error;
} finally {
  if (server && !exited) {
    server.kill();
    await Promise.race([new Promise(resolve => server.once("exit", resolve)), sleep(2000)]);
    if (!exited) server.kill("SIGKILL");
  }
  await rm(release, { recursive: true, force: true });
}
