import { readFileSync } from "node:fs";
import { SOURCES, HISTORY_MONTHS } from "./config.js";
import { loadRequests311 } from "./csv311.js";
import { loadTtc } from "./ttc.js";
import { shiftMonth, latestCompleteMonth } from "./aggregate.js";

// Loads aggregated monthly counts for one source, from the live portal or the offline fixture.
export async function loadRows(sourceKey, { mode = process.env.DATA_MODE ?? "live", endMonth = latestCompleteMonth() } = {}) {
  const source = SOURCES[sourceKey];
  if (!source) throw new Error(`unknown source "${sourceKey}"`);

  if (mode === "fixture") {
    return JSON.parse(readFileSync(new URL(`../fixtures/${sourceKey}.json`, import.meta.url), "utf8"));
  }

  const args = {
    slug: source.slug,
    dateField: source.dateField,
    groupField: source.groupField,
    categoryField: source.categoryField,
    sinceMonth: shiftMonth(endMonth, -(HISTORY_MONTHS - 1)),
    endMonth,
  };

  if (source.format === "zip") return loadRequests311(args);
  if (source.format === "dump") return loadTtc(args);
  throw new Error(`unsupported data format "${source.format}" for ${sourceKey}`);
}
