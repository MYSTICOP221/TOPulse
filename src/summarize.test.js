import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPrompt } from "./summarize.js";

const trends = {
  endMonth: "2026-11",
  windowMonths: 3,
  minCount: 30,
  citywide: { current: 300, prior: 250, pct: 20, suppressed: false },
  groups: [
    { group: "Ward 4", current: 200, prior: 100, pct: 100, suppressed: false },
    { group: "Ward 9", current: 4, prior: 1, pct: null, suppressed: true },
  ],
};

test("the prompt includes the computed figures and the coverage note", () => {
  const prompt = buildPrompt(trends, "311 service requests", "Only some divisions are covered.");
  assert.match(prompt, /"pct": 100/);
  assert.match(prompt, /Only some divisions are covered/);
});

test("suppressed groups are listed so the model cannot estimate them", () => {
  const prompt = buildPrompt(trends, "311 service requests", "x");
  assert.match(prompt, /"suppressedGroups": \[\s*"Ward 9"\s*\]/);
});
