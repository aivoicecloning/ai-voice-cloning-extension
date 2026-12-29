import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { build, loadEnv } from "vite";
import { createManifest } from "./manifest.mjs";

/** Builds the extension into "dist". With --release packs a build for the Chrome Web Store and tags the commit. */
const root = fileURLToPath(new URL("..", import.meta.url));
process.chdir(root);
const isRelease = process.argv.includes("--release");
const outDir = process.env.OUT_DIR ?? (isRelease ? "release" : "dist");
const env = { ...loadEnv("production", root, ["VITE_", "EXTENSION_"]), ...process.env };
if (!env.VITE_SITE_URL) throw new Error("VITE_SITE_URL is missing, see .env.example");
if (!env.VITE_GOOGLE_CLIENT_ID) console.warn("VITE_GOOGLE_CLIENT_ID is missing: signing in will not work");

const json = async (path) => JSON.parse(await readFile(path, "utf8"));
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const save = (path, data) => writeFile(`${outDir}/${path}`, JSON.stringify(data, null, 2));

const { version } = await json("package.json");
const tag = `v.${version}`;
const archive = `${env.EXTENSION_RELEASES_DIR}/${tag}.zip`;
if (isRelease) {
  if (!env.EXTENSION_RELEASES_DIR) throw new Error("EXTENSION_RELEASES_DIR is missing, see .env.example");
  if (git("status", "--porcelain")) throw new Error("Commit all changes first: the tag must point to what is released");
  if (git("tag", "--list", tag) || existsSync(archive)) throw new Error(`${tag} is already released, raise the version`);
}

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

const key = isRelease ? undefined : env.EXTENSION_KEY;
await save("manifest.json", createManifest({ version, siteUrl: env.VITE_SITE_URL, key }));

if (isRelease) {
  await mkdir(env.EXTENSION_RELEASES_DIR, { recursive: true });
  // Both Windows and macOS have bsdtar, which writes ZIP files.
  const tar = process.platform === "win32" ? `${process.env.SystemRoot}\\System32\\tar.exe` : "bsdtar";
  // Named one by one: with "." the names begin with "./", and the store does not find the manifest.
  execFileSync(tar, ["-a", "-c", "-f", archive, "-C", outDir, ...(await readdir(outDir))]);
  await rm(outDir, { recursive: true, force: true });
  git("tag", "-a", tag, "-m", `Release ${tag}`);
  console.log(`Ready for the store: ${archive}, tag ${tag}`);
}
