/**
 * Screenshot helper for the user guide.
 *
 * Saves to docs/user-guide/screenshots/<chapter>-<nn>-<slug>.png. When
 * `targets` is passed, the target elements are scrolled into view, captured,
 * and an amber highlight box (with numbered badges when several targets are
 * given) is composited onto the PNG with sharp. The app's DOM is never
 * mutated — highlights exist only in the saved image.
 */
import { type Locator, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

export interface SnapOptions {
  fullPage?: boolean;
  targets?: Locator | Locator[];
  /** Override the output path (used by the infrastructure smoke only). */
  path?: string;
}

export const SCREENSHOT_DIR = "docs/user-guide/screenshots";

const HIGHLIGHT = {
  stroke: "#f59e0b",
  fill: "rgba(245, 158, 11, 0.12)",
  strokeWidth: 4,
  padding: 6,
  radius: 8,
} as const;

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

function clampBox(box: Box, bounds: { width: number; height: number }): Box {
  const x = Math.max(0, box.x);
  const y = Math.max(0, box.y);
  const right = Math.min(bounds.width, box.x + box.width);
  const bottom = Math.min(bounds.height, box.y + box.height);
  return { x, y, width: right - x, height: bottom - y };
}

function overlaySvg(
  boxes: Box[],
  bounds: { width: number; height: number }
): string {
  const parts: string[] = [];
  boxes.forEach((box, index) => {
    const x = Math.max(0, box.x - HIGHLIGHT.padding);
    const y = Math.max(0, box.y - HIGHLIGHT.padding);
    const width = Math.min(
      bounds.width - x,
      box.width + HIGHLIGHT.padding * 2
    );
    const height = Math.min(
      bounds.height - y,
      box.height + HIGHLIGHT.padding * 2
    );
    parts.push(
      `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${HIGHLIGHT.radius}" fill="${HIGHLIGHT.fill}" stroke="${HIGHLIGHT.stroke}" stroke-width="${HIGHLIGHT.strokeWidth}"/>`
    );
    if (boxes.length > 1) {
      const r = 11;
      const cx = Math.min(bounds.width - r - 2, x + 2);
      const cy = Math.max(r + 2, y + 2);
      parts.push(
        `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${HIGHLIGHT.stroke}"/>`,
        `<text x="${cx}" y="${cy + 4}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="13" font-weight="700" fill="#ffffff">${index + 1}</text>`
      );
    }
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${bounds.width}" height="${bounds.height}" viewBox="0 0 ${bounds.width} ${bounds.height}">${parts.join("")}</svg>`;
}

/**
 * Hides dev-only chrome for the capture: the floating Next.js dev-tools
 * badge, and the transaction form's development-only "Auto-fill" shortcut.
 * Test-browser-only; the app's behavior is untouched.
 */
async function hideDevOverlay(page: Page): Promise<void> {
  await page
    .addStyleTag({ content: "nextjs-portal { display: none !important; }" })
    .catch(() => {
      // page mid-navigation or closed — the screenshot below will report it
    });
  await page
    .evaluate(() => {
      document
        .querySelectorAll('[role="dialog"] button')
        .forEach((button) => {
          if (button.textContent?.trim() === "Auto-fill") {
            (button as HTMLElement).style.display = "none";
          }
        });
    })
    .catch(() => {
      // page mid-navigation or closed — the screenshot below will report it
    });
}

/**
 * Waits for the page to settle before a capture:
 * 1. finite CSS animations (Radix dialog/popover enter, toast transitions)
 *    finish — infinite ones (spinners) are ignored; capped at 1.5s;
 * 2. Recharts animates its pie from JS (not CSS), so when a chart is on
 *    screen wait out its default 1500ms animation.
 */
async function settleAnimations(page: Page): Promise<void> {
  await page
    .evaluate(async () => {
      const running = document.getAnimations().filter((animation) => {
        const timing = animation.effect?.getComputedTiming();
        if (!timing || timing.iterations === Infinity) return false;
        return animation.playState === "running";
      });
      await Promise.race([
        Promise.all(running.map((a) => a.finished.catch(() => undefined))),
        new Promise((resolve) => setTimeout(resolve, 1500)),
      ]);
      if (document.querySelector(".recharts-wrapper")) {
        await new Promise((resolve) => setTimeout(resolve, 1600));
      }
    })
    .catch(() => {
      // page mid-navigation or closed — the screenshot below will report it
    });
}

export async function snap(
  page: Page,
  chapter: string,
  step: number,
  slug: string,
  opts: SnapOptions = {}
): Promise<void> {
  const fileName = `${chapter}-${String(step).padStart(2, "0")}-${slug}.png`;
  const outPath = opts.path ?? path.join(SCREENSHOT_DIR, fileName);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  await hideDevOverlay(page);
  await settleAnimations(page);

  const targetList = opts.targets
    ? Array.isArray(opts.targets)
      ? opts.targets
      : [opts.targets]
    : [];

  if (targetList.length > 0 && opts.fullPage) {
    throw new Error("snap: `fullPage` and `targets` are mutually exclusive");
  }

  if (targetList.length === 0) {
    await page.screenshot({ path: outPath, fullPage: opts.fullPage });
    return;
  }

  // Scroll each target into view so its bounding box is inside the viewport.
  for (const locator of targetList) {
    try {
      await locator.first().scrollIntoViewIfNeeded({ timeout: 3000 });
    } catch {
      // let boundingBox() decide whether there is anything to highlight
    }
  }

  const viewport = page.viewportSize() ?? { width: 1280, height: 800 };
  const boxes: Box[] = [];
  for (const locator of targetList) {
    const raw = await locator
      .first()
      .boundingBox()
      .catch(() => null);
    if (!raw) {
      console.warn(
        `snap: target for ${outPath} has no bounding box — skipping highlight`
      );
      continue;
    }
    const clamped = clampBox(raw, viewport);
    if (clamped.width <= 2 || clamped.height <= 2) {
      console.warn(
        `snap: target for ${outPath} is outside the viewport — skipping highlight`
      );
      continue;
    }
    boxes.push(clamped);
  }

  const shot = await page.screenshot();
  if (boxes.length === 0) {
    fs.writeFileSync(outPath, shot);
    return;
  }

  const svg = overlaySvg(boxes, viewport);
  await sharp(shot)
    .composite([{ input: Buffer.from(svg), top: 0, left: 0 }])
    .toFile(outPath);
}
