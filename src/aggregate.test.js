import { test } from "node:test";
import assert from "node:assert/strict";
import { computeTrends, shiftMonth, latestCompleteMonth, monthlyTotals } from "./aggregate.js";

test("shiftMonth handles year boundaries", () => {
  assert.equal(shiftMonth("2026-01", -1), "2025-12");
  assert.equal(shiftMonth("2025-12", 1), "2026-01");
  assert.equal(shiftMonth("2026-11", -12), "2025-11");
});

test("latestCompleteMonth is the month before the current one", () => {
  assert.equal(latestCompleteMonth(new Date("2026-12-04T12:00:00Z")), "2026-11");
  assert.equal(latestCompleteMonth(new Date("2026-01-15T12:00:00Z")), "2025-12");
});

test("monthlyTotals sums across groups and categories", () => {
  const totals = monthlyTotals([
    { month: "2026-01", group: "A", category: "x", n: 2 },
    { month: "2026-01", group: "B", category: "y", n: 3 },
    { month: "2026-02", group: "A", category: "x", n: 1 },
  ]);
  assert.deepEqual(totals, [{ month: "2026-01", n: 5 }, { month: "2026-02", n: 1 }]);
});

test("computes percent change for the window against the same months last year", () => {
  const rows = [];
  for (const m of ["2026-09", "2026-10", "2026-11"]) rows.push({ month: m, group: "Ward 1", category: "p", n: 100 });
  for (const m of ["2025-09", "2025-10", "2025-11"]) rows.push({ month: m, group: "Ward 1", category: "p", n: 50 });
  const t = computeTrends(rows, { endMonth: "2026-11", windowMonths: 3, minCount: 30 });
  const g = t.groups.find((x) => x.group === "Ward 1");
  assert.equal(g.current, 300);
  assert.equal(g.prior, 150);
  assert.equal(g.pct, 100);
});

test("small counts are suppressed rather than reported as a percentage", () => {
  const rows = [
    { month: "2026-11", group: "Tiny", category: "p", n: 4 },
    { month: "2025-11", group: "Tiny", category: "p", n: 1 },
  ];
  const t = computeTrends(rows, { endMonth: "2026-11", windowMonths: 1, minCount: 30 });
  const g = t.groups.find((x) => x.group === "Tiny");
  assert.equal(g.pct, null);
  assert.equal(g.suppressed, true);
});

test("comparison window ends at the latest month present in the data", () => {
  const rows = [
    { month: "2025-08", group: "Line 1", category: "x", n: 40 },
    { month: "2025-09", group: "Line 1", category: "x", n: 50 },
    { month: "2025-10", group: "Line 1", category: "x", n: 60 },
    { month: "2026-08", group: "Line 1", category: "x", n: 80 },
    { month: "2026-09", group: "Line 1", category: "x", n: 90 },
    { month: "2026-10", group: "Line 1", category: "x", n: 100 },
  ];
  const t = computeTrends(rows, { endMonth: "2026-11", windowMonths: 3, minCount: 30 });
  assert.equal(t.endMonth, "2026-10");
  assert.equal(t.dataThroughMonth, "2026-10");
  assert.equal(t.citywide.current, 270);
  assert.equal(t.citywide.prior, 150);
});

test("groups absent from both comparison windows are omitted", () => {
  const rows = [
    { month: "2024-01", group: "Old label", category: "x", n: 9 },
    { month: "2025-11", group: "Current line", category: "x", n: 40 },
    { month: "2026-11", group: "Current line", category: "x", n: 50 },
  ];
  const t = computeTrends(rows, { endMonth: "2026-11", windowMonths: 1, minCount: 30 });
  assert.deepEqual(t.groups.map((group) => group.group), ["Current line"]);
});
