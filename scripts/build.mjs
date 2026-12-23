import { execFileSync } from "node:child_process";
import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { build, loadEnv } from "vite";
import { createManifest, storeLocales } from "./manifest.mjs";

/** Builds the extension into "dist". With --zip packs a build for the Chrome Web Store and leaves "dist" alone. */
const root = fileURLToPath(new URL("..", import.meta.url));
process.chdir(root);
const isRelease = process.argv.includes("--zip");
const outDir = process.env.OUT_DIR ?? (isRelease ? "release" : "dist");
const env = { ...loadEnv("production", root, ["VITE_", "EXTENSION_"]), ...process.env };
if (!env.VITE_SITE_URL) throw new Error("VITE_SITE_URL is missing, see .env.example");
if (!env.VITE_GOOGLE_CLIENT_ID) console.warn("VITE_GOOGLE_CLIENT_ID is missing: signing in will not work");

const json = async (path) => JSON.parse(await readFile(path, "utf8"));
const save = (path, data) => writeFile(`${outDir}/${path}`, JSON.stringify(data, null, 2));

await rm(outDir, { recursive: true, force: true });
await mkdir(`${outDir}/icons`, { recursive: true });

/** A script without imports: Chrome cannot load modules in content scripts. */
const script = (name, entry, format) =>
  build({
    logLevel: "warn",
    publicDir: false,
    build: {
      outDir,
      emptyOutDir: false,
      rolldownOptions: { input: entry, output: { format, entryFileNames: `${name}.js`, codeSplitting: false } },
    },
  });

await Promise.all([
  build({
    logLevel: "warn",
    build: {
      outDir,
      emptyOutDir: false,
      target: "chrome116",
      rolldownOptions: { input: ["tab.html", "panel.html", "microphone.html"] },
    },
  }),
  script("background", "src/background/index.ts", "es"),
  script("page", "src/content/page.ts", "iife"),
  script("site", "src/content/site.ts", "iife"),
  cp("messages", `${outDir}/messages`, { recursive: true }),
  ...[16, 32, 48, 128].map((size) =>
    sharp("public/icons/icon.svg", { density: 300 }).resize(size).png().toFile(`${outDir}/icons/${size}.png`),
  ),
]);

for (const file of await readdir("messages")) {
  const { extension } = await json(`messages/${file}`);
  for (const locale of storeLocales(file.replace(".json", ""))) {
    await mkdir(`${outDir}/_locales/${locale}`, { recursive: true });
    await save(`_locales/${locale}/messages.json`, { description: { message: extension.description } });
  }
}

const { version } = await json("package.json");
const key = isRelease ? undefined : env.EXTENSION_KEY;
await save("manifest.json", createManifest({ version, siteUrl: env.VITE_SITE_URL, key }));

if (isRelease) {
  const archive = `voice-cloning-extension-${version}.zip`;
  await rm(archive, { force: true });
  // Both Windows and macOS have bsdtar, which writes ZIP files.
  const tar = process.platform === "win32" ? `${process.env.SystemRoot}\\System32\\tar.exe` : "bsdtar";
  execFileSync(tar, ["-a", "-c", "-f", archive, "-C", outDir, "."]);
  console.log(`Ready for the store: ${archive}`);
}
