import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const css = readFileSync("site/style.css", "utf8");
const vars = (s: string) => [...s.matchAll(/--([a-z]+):/g)].map((m) => m[1]).sort();

describe("dark theme", () => {
  const dark = css.slice(css.indexOf("@media (prefers-color-scheme: dark)"));
  it("exists and redefines every colour variable of :root", () => {
    expect(dark.startsWith("@media (prefers-color-scheme: dark)")).toBe(true);
    const root = css.match(/:root \{([^}]*)\}/)?.[1] ?? "";
    expect(vars(dark.match(/:root \{([^}]*)\}/)?.[1] ?? "x")).toEqual(vars(root));
  });
  it("keeps white-on-accent numbers readable (accent is light in dark mode)", () => {
    expect(dark).toMatch(/\.card-head \.no \{ color:#0f1620; \}/);
  });
});
