// Prints /resume/ to public/dan-wirz-resume.pdf with an installed Chromium browser (ADR 0011).
//
//   pnpm resume:pdf               build, print, write the page-text hash
//   pnpm resume:pdf --check       no browser: fail if the résumé page text no longer matches the committed hash
//   --no-build                    reuse dist/ instead of running astro build
//
// The browser comes from CHROME_BIN, or the first of Chrome, Edge, Chromium, Brave found. No dependencies.
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(import.meta.url), "../..");
const dist = join(root, "dist");
const pdfPath = join(root, "public/dan-wirz-resume.pdf");
const hashPath = join(root, "docs/resume-pdf.sha256");
// A guard against a broken print layout, not a length target (ADR 0011). RESUME_MAX_PAGES overrides it, loudly.
const MAX_PAGES = Number(process.env.RESUME_MAX_PAGES ?? 3);

const args = new Set(process.argv.slice(2));
const check = args.has("--check");

function build() {
  if (args.has("--no-build") && existsSync(join(dist, "resume/index.html"))) return;
  execFileSync("pnpm", ["exec", "astro", "build"], { cwd: root, stdio: "inherit" });
}

// Hash of the résumé's text only (the `.resume` block, tags stripped, whitespace collapsed), so a
// change to the nav or the styling doesn't count as stale but any change to the wording does.
function pageHash() {
  const html = readFileSync(join(dist, "resume/index.html"), "utf8");
  const start = html.indexOf('<div class="resume');
  const end = html.indexOf("</main>", start);
  if (start < 0 || end < 0) throw new Error('Could not find <div class="resume"> in dist/resume/index.html');
  const text = html
    .slice(start, end)
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return createHash("sha256").update(text).digest("hex");
}

function findBrowser() {
  const candidates = [
    process.env.CHROME_BIN,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
    "google-chrome",
    "google-chrome-stable",
    "chromium",
    "chromium-browser",
    "microsoft-edge",
  ].filter(Boolean);
  for (const c of candidates) {
    if (c.startsWith("/")) {
      if (existsSync(c)) return c;
      continue;
    }
    try {
      return execFileSync("which", [c], { encoding: "utf8" }).trim();
    } catch {}
  }
  throw new Error("No Chromium browser found. Install Chrome, or set CHROME_BIN to one.");
}

// Root-relative asset URLs (/_astro/...) mean the page needs a server, not file://.
function serve() {
  const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2" };
  const server = createServer((req, res) => {
    let p = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^(\.\.[/\\])+/, "");
    if (p.endsWith("/")) p += "index.html";
    const file = join(dist, p);
    if (!file.startsWith(dist) || !existsSync(file)) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(server)));
}

// Page objects are `/Type /Page`; the page tree is `/Type /Pages`.
function countPages(file) {
  return (readFileSync(file, "latin1").match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length;
}

build();
const hash = pageHash();

if (check) {
  const stored = existsSync(hashPath) ? readFileSync(hashPath, "utf8").trim() : "";
  if (stored !== hash) {
    console.error("The committed résumé PDF is stale: /resume/ text changed since it was generated.\nRun `pnpm resume:pdf` (or the Résumé PDF workflow) and commit public/dan-wirz-resume.pdf and docs/resume-pdf.sha256.");
    process.exit(1);
  }
  console.log("Résumé PDF is current with /resume/.");
  process.exit(0);
}

const browser = findBrowser();
const server = await serve();
mkdirSync(join(root, "public"), { recursive: true });
try {
  const url = `http://127.0.0.1:${server.address().port}/resume/`;
  // A throwaway profile keeps Chrome from touching (or waiting on) the user's own.
  const profile = mkdtempSync(join(tmpdir(), "resume-pdf-"));
  const flags = ["--headless", "--disable-gpu", "--no-first-run", "--disable-dev-shm-usage", `--user-data-dir=${profile}`, "--no-pdf-header-footer", `--print-to-pdf=${pdfPath}`];
  if (process.env.CI) flags.push("--no-sandbox"); // the CI runner's sandbox forbids Chrome's own
  // The server must answer while Chrome runs, so this can't be execFileSync (it blocks the event loop).
  await new Promise((ok, fail) => {
    const child = spawn(browser, [...flags, url], { stdio: ["ignore", "inherit", "inherit"] });
    const timer = setTimeout(() => { child.kill("SIGKILL"); fail(new Error("Chrome did not finish printing in 60 s")); }, 60_000);
    child.on("exit", (code) => { clearTimeout(timer); code === 0 ? ok() : fail(new Error(`Chrome exited with ${code}`)); });
    child.on("error", fail);
  });
  rmSync(profile, { recursive: true, force: true });
} finally {
  server.close();
}

const pages = countPages(pdfPath);
console.log(`${pdfPath}: ${pages} page${pages === 1 ? "" : "s"}`);
if (pages < 1 || pages > MAX_PAGES) {
  console.error(`Expected 1 to ${MAX_PAGES} pages, got ${pages}. The record is not cut to fit: shorten it in documents/portfolio/ or revisit the limit (RESUME_MAX_PAGES).`);
  process.exit(1);
}
if (MAX_PAGES !== 3) console.warn(`Warning: page limit raised to ${MAX_PAGES} by RESUME_MAX_PAGES (default 3).`);
writeFileSync(hashPath, hash + "\n");
console.log(`Wrote ${hashPath}`);
