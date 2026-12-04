import { parse } from "csv-parse/sync";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { listResources } from "./ckan.js";
import { monthOf } from "./csv311.js";
import { TTC_LINE_ALIASES, TTC_LINE_NAMES } from "./config.js";

// TTC delay data is in the datastore, so the whole table can be downloaded as CSV from its dump link.
// This avoids the SQL endpoint, which the portal may not allow.
const CACHE_DIR = new URL("../data/ttc/", import.meta.url);
const CACHE_MAX_AGE_MS = 24 * 3600_000;
const HEADERS = { "User-Agent": "topulse/1.0 (public dashboard)" };

async function dumpUrlFor(slug) {
  const resources = await listResources(slug);
  const hit = resources.find((r) => /\/datastore\/dump\//.test(r.url ?? "") && /delay/i.test(r.name ?? ""));
  if (!hit) throw new Error(`no datastore CSV dump found for dataset "${slug}"`);
  return hit.url;
}

async function csvText(slug) {
  mkdirSync(CACHE_DIR, { recursive: true });
  const file = new URL("delays.csv", CACHE_DIR);
  if (existsSync(file) && Date.now() - statSync(file).mtimeMs < CACHE_MAX_AGE_MS) {
    return readFileSync(file, "utf8");
  }
  const url = await dumpUrlFor(slug);
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(300_000) });
  if (!res.ok) throw new Error(`TTC download failed: HTTP ${res.status}`);
  const text = await res.text();
  writeFileSync(file, text);
  return text;
}

// Counts delays per month, line, and cause code for the requested months.
export function aggregateTtcCsv(text, { dateField, groupField, categoryField, sinceMonth, endMonth }) {
  const records = parse(text, {
    columns: true,
    skip_empty_lines: true,
    bom: true,
    relax_column_count: true,
    record_delimiter: ["\r\n", "\n"],
  });
  const counts = new Map();
  for (const rec of records) {
    const month = monthOf(rec[dateField]);
    if (!month || month < sinceMonth || month > endMonth) continue;
    const rawLine = String(rec[groupField] ?? "").trim() || "Unknown";
    const parts = rawLine.toUpperCase().replace(/\s+/g, " ").split("/").map((part) => part.trim());
    const codes = parts.map((part) => TTC_LINE_ALIASES[part] ?? part);
    const knownCodes = [...new Set(codes)];
    const group = knownCodes.length > 1 && knownCodes.every((code) => TTC_LINE_NAMES[code])
      ? `Multiple lines (${knownCodes
        .sort((a, b) => Object.keys(TTC_LINE_NAMES).indexOf(a) - Object.keys(TTC_LINE_NAMES).indexOf(b))
        .map((code) => TTC_LINE_NAMES[code])
        .join(" + ")})`
      : (knownCodes.length === 1 ? TTC_LINE_NAMES[knownCodes[0]] ?? rawLine : rawLine);
    const category = String(rec[categoryField] ?? "").trim() || "Unknown";
    const key = `${month}\u0000${group}\u0000${category}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts].map(([key, n]) => {
    const [month, group, category] = key.split("\u0000");
    return { month, group, category, n };
  });
}

export async function loadTtc(args) {
  return aggregateTtcCsv(await csvText(args.slug), args);
}
