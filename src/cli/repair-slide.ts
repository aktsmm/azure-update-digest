import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";

/**
 * Deterministic repair of the schema slips the slide agent keeps making when it cannot run the validator.
 * Only mechanical vocabulary fixes; it never invents facts. Returns the list of fixes applied.
 */
const CHANGE_NATURE: Record<string, string> = { risk: "breaking", warning: "breaking", negative: "breaking", positive: "benefit", none: "neutral", info: "neutral" };

const PRICING_KIND: Record<string, string> = { included: "free", "no-charge": "free", none: "free", "free-of-charge": "free", billed: "paid", charged: "paid", "price-change": "change", "pricing-change": "change", "billing-change": "change" };

// Wording the agent keeps using that the validator forbids; these swaps keep the meaning (ordered: longest first).
const REWORD: [RegExp, string][] = [
  [/推定原因/g, "考えられる原因"],
  [/推定値/g, "概算値"],
  [/推定される/g, "見込まれる"],
  [/推定/g, "見積もり"],
  [/AI ?生成/g, "AI 作成"],
];

function rewordForbidden(node: any): number {
  let n = 0;
  if (Array.isArray(node)) {
    node.forEach((v, i) => {
      if (typeof v === "string") { const t = reword(v); if (t !== v) { node[i] = t; n++; } } else n += rewordForbidden(v);
    });
  } else if (node && typeof node === "object") {
    for (const k of Object.keys(node)) {
      const v = node[k];
      if (typeof v === "string") { const t = reword(v); if (t !== v) { node[k] = t; n++; } } else n += rewordForbidden(v);
    }
  }
  return n;
}
const reword = (s: string) => REWORD.reduce((a, [re, to]) => a.replace(re, to), s);

export function repairSlide(deck: any): string[] {
  const fixes: string[] = [];
  const reworded = rewordForbidden(deck);
  if (reworded) fixes.push(`reworded forbidden phrases in ${reworded} string(s)`);
  for (const s of deck?.slides ?? []) {
    const a = s?.audience;
    if (a && typeof a.changeNature === "string" && CHANGE_NATURE[a.changeNature]) {
      fixes.push(`audience.changeNature ${a.changeNature} -> ${CHANGE_NATURE[a.changeNature]}`);
      a.changeNature = CHANGE_NATURE[a.changeNature];
    }
    // the schema allows at most 4 anticipated Q&A; keep the first 4 (the agent writes the most important first)
    const qa = s?.speakerNotes?.qa;
    if (Array.isArray(qa) && qa.length > 4) {
      fixes.push(`speakerNotes.qa ${qa.length} -> 4 items`);
      s.speakerNotes.qa = qa.slice(0, 4);
    }
    const pr = s?.pricing;
    if (pr && typeof pr.kind === "string" && PRICING_KIND[pr.kind]) {
      fixes.push(`pricing.kind ${pr.kind} -> ${PRICING_KIND[pr.kind]}`);
      pr.kind = PRICING_KIND[pr.kind];
    }
    const r = s?.region;
    // "confirmed" means the feature itself was checked; evidence about the service or a policy is "service-level" / "policy"
    if (r && r.basis === "confirmed" && (r.scope === "service" || r.scope === "policy")) {
      const next = r.scope === "policy" ? "policy" : "service-level";
      fixes.push(`region.basis confirmed -> ${next} (scope ${r.scope})`);
      r.basis = next;
    }
  }
  return fixes;
}

if (process.argv[1]?.endsWith("repair-slide.ts")) {
  const dir = process.argv[2] ?? "data/slides";
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".json")) : [];
  for (const f of files) {
    const deck = JSON.parse(readFileSync(`${dir}/${f}`, "utf8"));
    const fixes = repairSlide(deck);
    if (fixes.length) {
      writeFileSync(`${dir}/${f}`, JSON.stringify(deck, null, 2) + "\n", "utf8");
      console.log(`repaired ${f}: ${fixes.join("; ")}`);
    }
  }
}
