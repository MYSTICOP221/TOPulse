import { test } from "node:test";
import assert from "node:assert/strict";
import { buildMonthlySql, quoteIdent } from "./query.js";

const base = {
  resourceId: "11111111-2222-3333-4444-555555555555",
  dateField: "Creation Date",
  groupField: "Ward",
  categoryField: "Service Request Type",
  since: "2024-05-01",
};

test("identifiers with quotes are escaped", () => {
  assert.equal(quoteIdent('we"ird'), '"we""ird"');
});

test("the SQL uses quoted identifiers and a validated date", () => {
  const sql = buildMonthlySql(base);
  assert.match(sql, /"Creation Date"/);
  assert.match(sql, />= '2024-05-01'/);
  assert.match(sql, /FROM "11111111-2222-3333-4444-555555555555"/);
});

test("rejects a malicious or malformed resource id", () => {
  assert.throws(() => buildMonthlySql({ ...base, resourceId: "x; DROP TABLE t" }), /invalid resource id/);
});

test("rejects a malformed date", () => {
  assert.throws(() => buildMonthlySql({ ...base, since: "2024-05-01' OR '1'='1" }), /since must be/);
});
