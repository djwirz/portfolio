// Sätteri (Astro 7's Markdown processor) plugin: build-time rewrites for the mirrored case-study markdown, which can't be edited here
// (the record is a mirror, ADR 0002). Two jobs, both static output, no client JavaScript:
//
// 1. ```mermaid blocks become inline SVG (beautiful-mermaid: pure JS, no browser), with
//    the source kept in a collapsed <details> for anyone who wants it.
// 2. Images hotlinked from raw.githubusercontent.com/djwirz/<repo>/main/... are served
//    from public/img/case-studies/<repo>-<file> instead, with width, height and lazy loading.
//    The files are copied there by hand (compressed where it helps); a missing file fails the build.
import { existsSync, readFileSync } from "node:fs";
import { defineMdastPlugin } from "satteri";
import { renderMermaidSVG } from "beautiful-mermaid";

const IMG_DIR = new URL("../../public/img/case-studies/", import.meta.url);
const RAW = /^https:\/\/raw\.githubusercontent\.com\/djwirz\/([^/]+)\/main\/(?:.*\/)?([^/]+)$/;

/** Pixel size from the file header (GIF, PNG, WebP, SVG): enough for width/height attributes. */
function sizeOf(file: URL): { width: number; height: number } {
  const b = readFileSync(file);
  const name = file.pathname;
  if (name.endsWith(".gif")) return { width: b.readUInt16LE(6), height: b.readUInt16LE(8) };
  if (name.endsWith(".png")) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  if (name.endsWith(".webp")) {
    // Lossy/lossless/extended WebP all carry the size; extended (VP8X) is what gif2webp writes.
    if (b.toString("ascii", 12, 16) === "VP8X") return { width: b.readUIntLE(24, 3) + 1, height: b.readUIntLE(27, 3) + 1 };
  }
  if (name.endsWith(".svg")) {
    const m = b.toString("utf8", 0, 2000).match(/viewBox=["'][\d.-]+ [\d.-]+ ([\d.]+) ([\d.]+)["']/);
    if (m) return { width: Math.round(Number(m[1])), height: Math.round(Number(m[2])) };
  }
  throw new Error(`case-study-plugin: can't read the size of ${name}`);
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Colours are the site's own tokens, so diagrams follow light and dark mode.
const THEME = {
  bg: "var(--background)",
  fg: "var(--foreground)",
  muted: "var(--muted-foreground)",
  // Not var(--muted)/var(--border): those names are the SVG's own variables, so they would point at themselves.
  surface: "color-mix(in srgb, var(--foreground) 5%, var(--background))",
  border: "color-mix(in srgb, var(--foreground) 25%, var(--background))",
  transparent: true,
  font: "ui-sans-serif, system-ui, sans-serif",
};

function diagram(source: string): string {
  const svg = renderMermaidSVG(source, THEME);
  // The renderer's stylesheet pulls Inter from Google Fonts; a static, privacy-clean
  // page shouldn't make that request, and THEME.font already names the fallback stack.
  // One line: a newline in a raw HTML node makes the Markdown parser reopen paragraphs inside <style>.
  return svg.replace(/@import url\([^)]*\);?/g, "").replace(/\s*\n\s*/g, " ");
}

const escapeAttr = (s: string) => escapeHtml(s).replace(/"/g, "&quot;");

export const caseStudyPlugin = defineMdastPlugin({
  name: "case-study",
  code(node, ctx) {
    if (node.lang !== "mermaid") return;
    const svg = diagram(node.value).replace("<svg ", '<svg role="img" aria-label="Flow diagram; the steps are in the diagram source below it." ');
    ctx.replaceNode(node, {
      type: "html",
      value:
        `<figure class="diagram">${svg}` +
        `<details><summary>Diagram source</summary><pre><code>${escapeHtml(node.value)}</code></pre></details></figure>`,
    });
  },
  image(node, ctx) {
    const m = node.url.match(RAW);
    if (!m) return;
    const file = `${m[1]}-${m[2]}`;
    // The two heavy GIFs were recompressed to animated WebP (fewer frames, smaller); look for that name first.
    const webp = file.replace(/\.gif$/, ".webp");
    const local = existsSync(new URL(webp, IMG_DIR)) ? webp : file;
    if (!existsSync(new URL(local, IMG_DIR))) throw new Error(`case-study plugin: copy ${m[0]} to public/img/case-studies/${file}`);
    const { width, height } = sizeOf(new URL(local, IMG_DIR));
    ctx.replaceNode(node, {
      type: "html",
      value: `<img src="/img/case-studies/${local}" alt="${escapeAttr(node.alt ?? "")}" width="${width}" height="${height}" loading="lazy" decoding="async">`,
    });
  },
});
