import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Needs Docker and a running service in the network E2E_NETWORK, where the website is http://web. People who have not
 * paid must be allowed the limits of a paid plan (Billing:FreeLimits of the backend).
 */
const network = process.env.E2E_NETWORK ?? "vc-projects-test_default";
const run = (command, args, env) =>
  execFileSync(command, args, { stdio: "inherit", env: { ...process.env, ...env } });

rmSync("test-results", { recursive: true, force: true });
mkdirSync("test-results", { recursive: true });
run("node", ["scripts/build.mjs"], {
  OUT_DIR: "test-results/dist",
  VITE_SITE_URL: "http://web",
  VITE_GOOGLE_CLIENT_ID: "test",
  VITE_CONTACT_EMAIL: "support@example.com",
});
// A shortcut presses the icon: the test cannot know where Chromium has drawn it.
const manifest = JSON.parse(readFileSync("test-results/dist/manifest.json", "utf8"));
manifest.commands = { _execute_action: { suggested_key: { default: "Alt+Shift+V" } } };
writeFileSync("test-results/dist/manifest.json", JSON.stringify(manifest));

const [, legalVersion] = readFileSync("src/shared/config.ts", "utf8").match(/LEGAL_VERSION = "(.+)"/);
writeFileSync("test-results/legal-version", legalVersion);

run("docker", ["build", "-q", "-t", "voice-extension-e2e", "e2e"]);
const scenario = ([name, ...args]) =>
  new Promise((done) => {
    const command = [
      "run", "--rm", "--init", "--shm-size=1g", "--network", network,
      "-v", `${resolve("e2e")}/${name}:/e2e/${name}:ro`,
      "-v", `${resolve("e2e")}/browser.mjs:/e2e/browser.mjs:ro`,
      "-v", `${resolve("test-results")}:/results`,
      "voice-extension-e2e", name, ...args,
    ];
    spawn("docker", command, { stdio: "inherit" }).on("exit", done);
  });

const scenarios = [
  ["behaviour.mjs"], ["people.mjs"], ["voices.mjs"], ["tabs.mjs"], ["generation.mjs"], ["payment.mjs"], ["layout.mjs", "panel"], ["layout.mjs", "tab"],
];
const codes = await Promise.all(scenarios.map(scenario));
process.exitCode = codes.every((code) => code === 0) ? 0 : 1;
