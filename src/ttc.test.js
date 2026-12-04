import { test } from "node:test";
import assert from "node:assert/strict";
import { aggregateTtcCsv } from "./ttc.js";

test("parses mixed CSV line endings and combines line aliases", () => {
  const csv = [
    "_id,Date,Line,Code\r\n",
    "1,2026-09-01,YU,MUO\n",
    "2,2026-09-02,YUS,MUO\n",
    "3,2026-09-03,YU/BD,MUO\n",
    "4,2026-09-04,BD/YUS,MUO\n",
    "5,2026-10-01,BD,MUO\n",
  ].join("");

  const rows = aggregateTtcCsv(csv, {
    dateField: "Date",
    groupField: "Line",
    categoryField: "Code",
    sinceMonth: "2026-09",
    endMonth: "2026-09",
  });

  assert.deepEqual(rows, [
    { month: "2026-09", group: "Line 1 Yonge-University", category: "MUO", n: 2 },
    { month: "2026-09", group: "Multiple lines (Line 1 Yonge-University + Line 2 Bloor-Danforth)", category: "MUO", n: 2 },
  ]);
});
