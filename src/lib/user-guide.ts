/**
 * Renders docs/user-guide.md into HTML for the in-app Help tab.
 *
 * The guide is the repository's own Markdown file (no user input), so the
 * renderer only needs the construct subset the guide uses: headings, paragraphs,
 * ordered/unordered lists, blockquotes (including nested code fences), fenced
 * code blocks, images, links, bold, italics, and inline code. Relative asset
 * paths are rewritten for the /help route; repo-relative file links (which
 * cannot resolve in the browser) render as plain references instead of dead
 * links.
 */
import fs from "node:fs";
import path from "node:path";

export type UserGuideLanguage = "en" | "vi";

/** One guide per supported UI language; both share the same screenshots. */
export const USER_GUIDE_MARKDOWN_PATHS: Record<UserGuideLanguage, string> = {
  en: path.join("docs", "user-guide.md"),
  vi: path.join("docs", "user-guide.vi.md"),
};

export const USER_GUIDE_SCREENSHOTS_DIR = path.join(
  "docs",
  "user-guide",
  "screenshots"
);

const SCREENSHOT_SRC_PREFIX = "user-guide/screenshots/";
export const HELP_SCREENSHOT_URL_PREFIX = "/help/screenshots/";
const SCREENSHOT_NAME_PATTERN = /^[a-z0-9][a-z0-9-]*\.png$/;

export function readUserGuideMarkdown(
  language: UserGuideLanguage = "en",
  rootDir: string = process.cwd()
): string {
  return fs.readFileSync(
    path.join(rootDir, USER_GUIDE_MARKDOWN_PATHS[language]),
    "utf8"
  );
}

/**
 * Maps a screenshot file name to its path under docs/user-guide/screenshots,
 * or null when the name is not a plain png file name inside that directory.
 */
export function resolveGuideScreenshotPath(
  name: string,
  rootDir: string = process.cwd()
): string | null {
  if (!SCREENSHOT_NAME_PATTERN.test(name)) {
    return null;
  }
  const dir = path.join(rootDir, USER_GUIDE_SCREENSHOTS_DIR);
  const fullPath = path.join(dir, name);
  if (path.dirname(fullPath) !== dir || !fs.existsSync(fullPath)) {
    return null;
  }
  return fullPath;
}

/** GitHub-style heading slug used by the guide's table-of-contents links. */
export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s+/g, "-");
}

export function renderUserGuideMarkdown(markdown: string): string {
  return renderBlocks(markdown.replace(/\r\n/g, "\n").split("\n"), new Map());
}

export interface RenderedUserGuide {
  /** Sidebar navigation extracted from the "Contents" / "Mục lục" section. */
  tocHtml: string;
  /** The article body without the table of contents section. */
  bodyHtml: string;
}

const TOC_HEADING = /^##\s+(Contents|Mục lục)\s*$/;
const TOC_ITEM = /^\s*(?:-|\d+\.)\s+(.+?)\s*$/;

/**
 * Splits the guide into a sidebar table of contents and the remaining body so
 * the Help page can render the TOC as a sticky sidebar.
 */
export function renderUserGuide(markdown: string): RenderedUserGuide {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const start = lines.findIndex((line) => TOC_HEADING.test(line));
  if (start === -1) {
    return { tocHtml: "", bodyHtml: renderBlocks(lines, new Map()) };
  }

  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^##\s/.test(lines[i])) {
      end = i;
      break;
    }
  }

  const title = TOC_HEADING.exec(lines[start])![1];
  const tocItems = lines
    .slice(start + 1, end)
    .map((line) => TOC_ITEM.exec(line))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match) => renderInline(match[1]));

  const tocHtml =
    tocItems.length > 0
      ? `<nav class="guide-toc" aria-label="${escapeHtml(title)}"><p class="guide-toc-title">${escapeHtml(title)}</p><ul>${tocItems
          .map((item) => `<li>${item}</li>`)
          .join("")}</ul></nav>`
      : "";

  const bodyLines = [...lines.slice(0, start), ...lines.slice(end)];
  return { tocHtml, bodyHtml: renderBlocks(bodyLines, new Map()) };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function rewriteImageSrc(src: string): string {
  if (src.startsWith(SCREENSHOT_SRC_PREFIX)) {
    return HELP_SCREENSHOT_URL_PREFIX + src.slice(SCREENSHOT_SRC_PREFIX.length);
  }
  return src;
}

/** Returns the href to use, or null for links to repo files (not served). */
function rewriteLinkHref(href: string): string | null {
  if (href.startsWith("#")) return href;
  if (/^https?:\/\//.test(href)) return href;
  if (href.startsWith(SCREENSHOT_SRC_PREFIX)) {
    return HELP_SCREENSHOT_URL_PREFIX + href.slice(SCREENSHOT_SRC_PREFIX.length);
  }
  return null;
}

function renderInline(raw: string): string {
  const codeSpans: string[] = [];
  let text = raw.replace(/`([^`]+)`/g, (_match, code: string) => {
    codeSpans.push(`<code>${escapeHtml(code)}</code>`);
    return `\u0000${codeSpans.length - 1}\u0000`;
  });

  text = escapeHtml(text);

  text = text.replace(
    /!\[([^\]]*)\]\(([^)\s]+)\)/g,
    (_match, alt: string, src: string) =>
      `<img src="${rewriteImageSrc(src)}" alt="${alt}" />`
  );

  text = text.replace(
    /\[([^\]]+)\]\(([^)\s]+)\)/g,
    (_match, label: string, href: string) => {
      const rewritten = rewriteLinkHref(href);
      if (rewritten === null) {
        return `<span class="guide-file-ref">${label}</span>`;
      }
      return `<a href="${rewritten}">${label}</a>`;
    }
  );

  text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, "$1<em>$2</em>");

  return text.replace(
    /\u0000(\d+)\u0000/g,
    (_match, index: string) => codeSpans[Number(index)]
  );
}

const FENCE_START = /^```(\S*)\s*$/;
const FENCE_END = /^```\s*$/;
const HEADING = /^(#{1,6})\s+(.+?)\s*#*\s*$/;
const UNORDERED_ITEM = /^- /;
const ORDERED_ITEM = /^\d+\.\s/;
const IMAGE_LINE = /^!\[([^\]]*)\]\(([^)\s]+)\)\s*$/;

function startsBlock(line: string): boolean {
  return (
    line.trim() === "" ||
    FENCE_START.test(line) ||
    HEADING.test(line) ||
    line.startsWith(">") ||
    UNORDERED_ITEM.test(line) ||
    ORDERED_ITEM.test(line) ||
    IMAGE_LINE.test(line)
  );
}

function collectListItems(
  lines: string[],
  start: number,
  marker: RegExp
): { items: string[]; next: number } {
  const items: string[] = [];
  let i = start;
  while (i < lines.length && marker.test(lines[i])) {
    let item = lines[i].replace(marker, "");
    i++;
    // Indented continuation lines belong to the current item.
    while (
      i < lines.length &&
      /^\s+\S/.test(lines[i]) &&
      !startsBlock(lines[i].trim())
    ) {
      item += " " + lines[i].trim();
      i++;
    }
    items.push(item);
  }
  return { items, next: i };
}

function renderBlocks(lines: string[], headingIds: Map<string, number>): string {
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim() === "") {
      i++;
      continue;
    }

    const fence = FENCE_START.exec(line);
    if (fence) {
      const language = fence[1];
      const code: string[] = [];
      i++;
      while (i < lines.length && !FENCE_END.test(lines[i])) {
        code.push(lines[i]);
        i++;
      }
      i++; // closing fence
      const langClass = language
        ? ` class="language-${escapeHtml(language)}"`
        : "";
      out.push(
        `<pre><code${langClass}>${escapeHtml(code.join("\n"))}</code></pre>`
      );
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      const level = heading[1].length;
      const text = heading[2];
      const base = slugifyHeading(text.replace(/`/g, "").replace(/\*\*/g, ""));
      const seen = headingIds.get(base) ?? 0;
      headingIds.set(base, seen + 1);
      const id = seen === 0 ? base : `${base}-${seen}`;
      out.push(`<h${level} id="${id}">${renderInline(text)}</h${level}>`);
      i++;
      continue;
    }

    if (line.startsWith(">")) {
      const inner: string[] = [];
      while (i < lines.length && lines[i].startsWith(">")) {
        inner.push(lines[i].replace(/^> ?/, ""));
        i++;
      }
      out.push(`<blockquote>${renderBlocks(inner, headingIds)}</blockquote>`);
      continue;
    }

    if (UNORDERED_ITEM.test(line)) {
      const { items, next } = collectListItems(lines, i, UNORDERED_ITEM);
      out.push(
        `<ul>${items.map((item) => `<li>${renderInline(item)}</li>`).join("")}</ul>`
      );
      i = next;
      continue;
    }

    if (ORDERED_ITEM.test(line)) {
      const { items, next } = collectListItems(lines, i, ORDERED_ITEM);
      out.push(
        `<ol>${items.map((item) => `<li>${renderInline(item)}</li>`).join("")}</ol>`
      );
      i = next;
      continue;
    }

    const image = IMAGE_LINE.exec(line);
    if (image) {
      const [, alt, src] = image;
      out.push(
        `<figure><img src="${rewriteImageSrc(escapeHtml(src))}" alt="${escapeHtml(alt)}" /></figure>`
      );
      i++;
      continue;
    }

    const paragraph: string[] = [line.trim()];
    i++;
    while (i < lines.length && !startsBlock(lines[i])) {
      paragraph.push(lines[i].trim());
      i++;
    }
    out.push(`<p>${renderInline(paragraph.join(" "))}</p>`);
  }

  return out.join("\n");
}
