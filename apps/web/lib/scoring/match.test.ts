import { expect, it } from "vitest";
import type { PostingAnalysis, Requirement } from "@/lib/contracts/analysis";
import { scorePosting } from "./match";

const posting: PostingAnalysis = {
  jdLang: "en",
  companyName: null,
  roleTitle: null,
  seniority: null,
  requirements: [],
  keywords: [],
  redFlags: [],
};

function requirement(text: string, type: Requirement["type"] = "must"): Requirement {
  return { text, type, category: "technical" };
}

it("weights the coverage rates of unequal groups 70/30 and rounds to two decimals", () => {
  const requirements = [
    requirement("TypeScript"), requirement("Go"), requirement("Rust"),
    requirement("Jira", "nice"),
  ];
  const input = { ...posting, requirements };
  expect(scorePosting(input, ["Built in TypeScript", "Used Jira"]).matchScore).toBe(53.33);
  expect(scorePosting(input, ["Used Go, Rust, and TypeScript"]).matchScore).toBe(70);
  expect(scorePosting(input, ["Used Jira"]).matchScore).toBe(30);
});

it.each(["must", "nice"] as const)("reweights a %s-only posting to 100", (type) => {
  const input = { ...posting, requirements: [requirement("SQL", type)] };
  expect(scorePosting(input, ["SQL"]).matchScore).toBe(100);
  expect(scorePosting(input, []).matchScore).toBe(0);
});

it("handles no requirements and does not treat keyword coverage as a score", () => {
  const input = { ...posting, keywords: [{ term: "SQL", kind: "tool" as const }] };
  expect(scorePosting(input, ["SQL"])).toMatchObject({
    matchScore: 0,
    keywords: [{ term: "SQL", presentInProfile: true }],
  });
});

it("matches whole phrases case-insensitively without merging facts or confusing skills", () => {
  const terms = ["Java", "SQL", "C", "C++", "Node.js", "gestión ágil", "data science", " "];
  const input: PostingAnalysis = {
    ...posting,
    keywords: terms.map((term) => ({ term, kind: "technical" })),
  };
  const result = scorePosting(input, [
    "JavaScript, PostgreSQL, C++, and Node.js.",
    "GESTIO\u0301N   ÁGIL",
    "data",
    "science",
  ]);
  expect(result.keywords.map(({ presentInProfile }) => presentInProfile))
    .toEqual([false, false, false, true, true, true, false, false]);
});
