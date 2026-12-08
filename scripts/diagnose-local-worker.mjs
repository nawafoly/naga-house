/**
 * Offline diagnostic for the NEW staging candidate, without deploying it.
 * Creates a new isolated LOCAL D1 database, builds in staging mode, starts
 * vite preview on loopback, tests the real compiled worker, and stops it.
 *
 * Usage: node scripts/diagnose-local-worker.mjs
 */
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const dbId = "403eb830-9185-46d3-96eb-d004e0fb563d";
const port = 18787;
const origin = "http://127.0.0.1:" + port;
const directory = resolve(root, ".cloudflare", "local-diagnostics", "run-" + Date.now());
const persistTo = join(directory, "d1-state");
const fixtureDir = join(directory, "fixture-migrations");
const logPath = join(directory, "diagnostic.log");
const isWindows = process.platform === "win32";
let preview = null;
mkdirSync(fixtureDir, { recursive: true });

function log(chunk) {
  appendFileSync(logPath, String(chunk), "utf8");
}

function execute(args, label, extraEnv = {}) {
  console.log("RUN " + label);
  log("\n# " + label + "\n");
  return new Promise((resolveTask, rejectTask) => {
    const processHandle = spawn("npx", ["--no-install", ...args], {
      cwd: root,
      env: { ...process.env, ...extraEnv },
      shell: isWindows,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let completed = false;
    const finish = (error) => {
      if (completed) return;
      completed = true;
      clearTimeout(timer);
      error ? rejectTask(error) : resolveTask();
    };
    const timer = setTimeout(() => {
      processHandle.kill();
      finish(new Error(label + " exceeded the local diagnostic time limit"));
    }, 120000);
    processHandle.stdout.on("data", (chunk) => { log(chunk); process.stdout.write(chunk); });
    processHandle.stderr.on("data", (chunk) => { log(chunk); process.stderr.write(chunk); });
    processHandle.on("error", (error) => finish(error));
    processHandle.on("close", (code) => {
      finish(code === 0 ? null : new Error(label + " failed (exit " + code + ")"));
    });
  });
}

function sampleSql() {
  return [
    "INSERT INTO events (id, slug, title_ar, image_url, category, city, venue, event_date, schedule_label, ticket_provider, ticket_url, status) VALUES",
    "('local-published', 'naga-local-published', 'تجربة محلية للنشر', 'https://images.unsplash.com/photo-1500000000', 'comedy', 'Jeddah', 'مكان اختبار محلي', '2027-01-15', 'الساعة تحدد لاحقًا', 'webook', 'https://webook.com/en/events/local-only-test', 'published');",
    "INSERT INTO events (id, slug, title_ar, image_url, category, city, venue, event_date, schedule_label, ticket_provider, ticket_url, status) VALUES",
    "('local-ended', 'naga-local-ended', 'تجربة محلية منتهية', 'https://images.unsplash.com/photo-1500000000', 'comedy', 'Jeddah', 'مكان اختبار محلي', '2025-11-12', 'انتهت الفعالية', 'platinumlist', 'https://jeddah.platinumlist.net/event-tickets/local-only-test', 'ended');",
    "INSERT INTO events (id, slug, title_ar, image_url, category, city, venue, event_date, schedule_label, ticket_provider, ticket_url, status) VALUES",
    "('local-draft', 'naga-local-draft', 'تجربة محلية مسودة', 'https://images.unsplash.com/photo-1500000000', 'comedy', 'Jeddah', 'مكان اختبار محلي', '2027-01-15', 'الساعة تحدد لاحقًا', 'webook', 'https://webook.com/en/events/local-only-test', 'draft');",
  ].join("\n") + "\n";
}

async function request(path) {
  const response = await fetch(origin + path, {
    redirect: "manual",
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
  });
  const body = await response.text();
  if (response.status >= 500) {
    // Synthetic local environment only: no user data or real auth credentials.
    console.error("LOCAL_HTTP_5XX " + path + ": " + body.slice(0, 750));
  }
  return response.status;
}

async function waitForLocalServer() {
  for (let attempt = 0; attempt < 90; attempt++) {
    if (preview && preview.exitCode !== null) {
      throw new Error("vite preview stopped before it was ready");
    }
    try {
      const status = await request("/login");
      if (status >= 100) return;
    } catch { /* local port not yet ready */ }
    await new Promise((resolveWait) => setTimeout(resolveWait, 650));
  }
  throw new Error("Local worker preview did not start");
}

function stopPreview() {
  if (!preview || !preview.pid) return;
  if (isWindows) {
    const killer = spawn("taskkill", ["/PID", String(preview.pid), "/T", "/F"], {
      windowsHide: true,
      stdio: "ignore",
      shell: true,
    });
    killer.on("error", () => {});
  } else {
    // Kill the full npx/vite process group so inherited pipes cannot keep CI alive.
    try { process.kill(-preview.pid, "SIGTERM"); } catch { preview.kill("SIGTERM"); }
  }
}

async function main() {
  console.log("NAGA_LOCAL_DIAGNOSTIC: no Cloudflare deployment, no remote D1, no Production changes.");
  console.log("All fixtures and D1 state are local: " + directory);
  if (!existsSync(join(root, "cloudflare.config.ts"))) {
    throw new Error("Run from an intact NAGA HOUSE repository");
  }

  // Cloudflare CLI --local and Vite's persistState use the same isolated path.
  await execute(["cf", "d1", "migrations", "apply", dbId, "--dir", "migrations", "--local", "--persist-to", persistTo], "LOCAL_D1_MIGRATIONS");
  writeFileSync(join(fixtureDir, "0005_local_only_fixture.sql"), sampleSql(), "utf8");
  await execute(["cf", "d1", "migrations", "apply", dbId, "--dir", fixtureDir, "--local", "--persist-to", persistTo], "LOCAL_D1_FIXTURES");
  await execute(["vite", "build", "--mode", "staging"], "STAGING_BUILD");

  const outputPath = join(root, ".cloudflare", "output", "v1", "config.json");
  if (!existsSync(outputPath)) throw new Error("Missing Cloudflare build output");
  const output = JSON.parse(readFileSync(outputPath, "utf8"));
  if (output.buildContext?.mode !== "staging") {
    throw new Error("Build mode is not staging; refusing to run candidate preview");
  }

  console.log("RUN LOCAL_COMPILED_WORKER_PREVIEW");
  preview = spawn("npx", [
    "--no-install", "vite", "preview", "--host", "127.0.0.1",
    "--port", String(port), "--strictPort", "--mode", "staging",
  ], {
    cwd: root,
    env: {
      ...process.env,
      NAGA_DIAG_PERSIST_TO: persistTo,
      // These are inert local-only placeholders, NEVER real service credentials.
      AUTH_GOOGLE_ID: "naga-diagnostic-google-id",
      AUTH_GOOGLE_SECRET: "naga-diagnostic-google-secret",
      AUTH_SECRET: "local-diagnostic-only-not-a-real-auth-secret-do-not-deploy-2026",
      ADMIN_BOOTSTRAP_EMAIL: "naga-admin@example.test",
      RESEND_API_KEY: "re_diagnostic_not_real",
      AUTH_EMAIL_FROM: "NAGA DIAGNOSTIC <noreply@example.test>",
    },
    shell: isWindows,
    detached: !isWindows,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  preview.stdout.on("data", (chunk) => { log(chunk); process.stdout.write(chunk); });
  preview.stderr.on("data", (chunk) => { log(chunk); process.stderr.write(chunk); });

  await waitForLocalServer();
  let failures = 0;
  const checks = [
    ["/", 200],
    ["/events", 200],
    ["/categories", 200],
    ["/events/naga-local-published", 200],
    ["/events/naga-local-ended", 200],
    ["/events/naga-local-draft", 404],
    ["/login", 200],
    ["/admin/login", 200],
    ["/account", 307],
    ["/admin/events", 307],
  ];
  for (const [path, expected] of checks) {
    try {
      const actual = await request(path);
      const ok = actual === expected;
      if (!ok) failures++;
      console.log((ok ? "PASS " : "FAIL ") + path + ": HTTP " + actual + " (expected " + expected + ")");
    } catch (error) {
      failures++;
      console.log("FAIL " + path + ": " + (error instanceof Error ? error.name : "request failed"));
    }
  }
  if (failures) {
    throw new Error("LOCAL_WORKER_PREVIEW_FAILED: " + failures + " route(s)");
  }
  console.log("LOCAL_WORKER_PREVIEW_PASSED");
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : "Local diagnostic failed");
  console.error("Diagnostic log (inspect before sharing): " + logPath);
  process.exitCode = 1;
} finally {
  stopPreview();
  console.log("LOCAL_DIAGNOSTIC_LOG=" + logPath);
}
