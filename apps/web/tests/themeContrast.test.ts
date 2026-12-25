import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Computed from the token source for the same reason as themeTokens.test.ts:
// jsdom cannot resolve custom properties, so nothing rendered can see a
// low-contrast pair.
const css = readFileSync(join(__dirname, "../src/index.css"), "utf8");

function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`no block for selector: ${selector}`);
  const body = css.slice(start, css.indexOf("\n}", start));
  return Object.fromEntries([...body.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map((match) => [match[1], match[2]]));
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((index) => {
    const channel = parseInt(hex.slice(index, index + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const light = tokens(":root");
const themes = { light, dark: { ...light, ...tokens(':root[data-theme="dark"]') } };

// WCAG 1.4.3: text needs 4.5:1.
const TEXT_PAIRS = [
  ["text", "bg"], ["text", "surface"], ["text", "secondary"],
  ["text-muted", "bg"], ["text-muted", "surface"], ["text-muted", "muted"], ["text-muted", "stay-soft"],
  ["accent", "bg"], ["accent", "surface"], ["accent-contrast", "accent"],
  ["danger", "bg"], ["danger", "surface"], ["warning", "surface"], ["warning", "stay-soft"],
  ["stay", "surface"], ["stay", "stay-soft"],
  // Timeline order numbers.
  ["accent-contrast", "stay"], ["accent-contrast", "text-muted"],
] as const;

// WCAG 1.4.11: control boundaries and state indicators need 3:1.
const NON_TEXT_PAIRS = [["input", "bg"], ["input", "surface"], ["accent", "surface"], ["route-selected", "surface"]] as const;

describe.each(Object.entries(themes))("%s theme contrast", (_name, theme) => {
  it.each(TEXT_PAIRS)("--%s is readable on --%s", (foreground, background) => {
    expect(contrast(theme[foreground], theme[background])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(NON_TEXT_PAIRS)("--%s is distinguishable on --%s", (foreground, background) => {
    expect(contrast(theme[foreground], theme[background])).toBeGreaterThanOrEqual(3);
  });
});

describe("surface tokens are never used as text", () => {
  it("does not paint text with --muted", () => {
    // --muted is a background. As a text colour it is 1.1:1 on --surface.
    expect(css).not.toMatch(/(?:^|[\s;{])color:\s*var\(--muted\)/m);
  });
});

describe("buttons start from a transparent background", () => {
  it("resets the browser's button face, which Preflight would otherwise do", () => {
    expect(css).toMatch(/@layer base \{[\s\S]*?\n {2}button \{\s*background-color:\s*transparent;/);
  });
});
