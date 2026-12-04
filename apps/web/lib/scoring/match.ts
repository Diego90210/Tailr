import type { Analysis, PostingAnalysis } from "@/lib/contracts/analysis";

function normalize(text: string) {
  return text.normalize("NFC").toLowerCase().trim().replace(/\s+/gu, " ");
}

export function scorePosting(posting: PostingAnalysis, factTexts: readonly string[]): Analysis {
  const facts = factTexts.map(normalize);
  // shortcut: literal evidence can miss paraphrases; revisit when richer coverage is available.
  function hasEvidence(text: string) {
    const phrase = normalize(text);
    if (!phrase || !/[\p{L}\p{N}]/u.test(phrase)) return false;
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const word = "[\\p{L}\\p{M}\\p{N}_+#]";
    const pattern = new RegExp(`(?<!${word})${escaped}(?!${word})`, "u");
    return facts.some((fact) => pattern.test(fact));
  }

  const groups = { must: { total: 0, matched: 0 }, nice: { total: 0, matched: 0 } };
  for (const { type, text } of posting.requirements) {
    groups[type].total++;
    if (hasEvidence(text)) groups[type].matched++;
  }

  let points = 0;
  let possible = 0;
  for (const [type, weight] of [["must", 70], ["nice", 30]] as const) {
    const { total, matched } = groups[type];
    if (!total) continue;
    points += weight * matched / total;
    possible += weight;
  }

  return {
    ...posting,
    matchScore: possible ? Math.round(points / possible * 10_000) / 100 : 0,
    keywords: posting.keywords.map((keyword) => ({
      ...keyword,
      presentInProfile: hasEvidence(keyword.term),
    })),
  };
}
