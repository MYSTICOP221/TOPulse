import AdmZip from "adm-zip";
import { parse } from "csv-parse";
import { Readable } from "node:stream";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { listResources } from "./ckan.js";

// 311 data is published as one ZIP of CSV per year, not through the datastore API.
const CACHE_DIR = new URL("../data/311/", import.meta.url);
const CACHE_MAX_AGE_MS = 24 * 3600_000; // re-download daily, because the current year's file keeps growing
const HEADERS = { "User-Agent": "topulse/1.0 (public dashboard)" };

// Years covered by a range of "YYYY-MM" months, inclusive.
export function yearsBetween(startMonth, endMonth) {
  const years = [];
  for (let y = Number(startMonth.slice(0, 4)); y <= Number(endMonth.slice(0, 4)); y++) years.push(y);
  return years;
}

// Turns common date formats into "YYYY-MM", or null if the value isn't recognised.
export function monthOf(value) {
  const s = String(value ?? "").trim();
  let m = s.match(/^(\d{4})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return `${m[3]}-${m[1].padStart(2, "0")}`;
  return null;
}

async function zipUrlForYear(slug, year) {
  const resources = await listResources(slug);
  const yearPattern = new RegExp(`(?<!\\d)${year}(?!\\d)`);
  const hit = resources.find(
    (r) => /zip/i.test(r.format ?? "") && yearPattern.test(`${r.name ?? ""} ${r.url ?? ""}`),
  );
  if (!hit) throw new Error(`no ZIP file found for ${year} in dataset "${slug}"`);
  return hit.url;
}

// Returns the ZIP for one year, from the local cache when it's fresh, otherwise downloaded.
export async function zipForYear(slug, year) {
  mkdirSync(CACHE_DIR, { recursive: true });
  const file = new URL(`sr${year}.zip`, CACHE_DIR);
  if (existsSync(file) && Date.now() - statSync(file).mtimeMs < CACHE_MAX_AGE_MS) {
    return readFileSync(file);
  }
  const url = await zipUrlForYear(slug, year);
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(600_000) });
  if (!res.ok) throw new Error(`download failed for ${year}: HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(file, buf);
  return buf;
}

// Streams the rows of the CSV inside a ZIP, as objects keyed by column name.
export async function* csvRecords(zipBuffer) {
  const entry = new AdmZip(zipBuffer).getEntries().find((e) => /\.csv$/i.test(e.entryName));
  if (!entry) throw new Error("no CSV file inside the ZIP");
  const parser = parse({ columns: true, skip_empty_lines: true, bom: true, relax_column_count: true });
  Readable.from([entry.getData()]).pipe(parser);
  yield* parser;
}

// Reads the first row of the latest complete year, so column names can be checked before aggregating.
export async function csvHeaderForYear(slug, year) {
  const zip = await zipForYear(slug, year);
  for await (const record of csvRecords(zip)) {
    return { fields: Object.keys(record), sample: record };
  }
  throw new Error(`no data rows found in the ${year} file`);
}

// Counts requests per month, group, and category across the years that cover the requested months.
export async function loadRequests311({ slug, dateField, groupField, categoryField, sinceMonth, endMonth }) {
  const counts = new Map();
  let unreadable = 0;
  for (const year of yearsBetween(sinceMonth, endMonth)) {
    const zip = await zipForYear(slug, year);
    for await (const rec of csvRecords(zip)) {
      const month = monthOf(rec[dateField]);
      if (!month) {
        unreadable++;
        continue;
      }
      if (month < sinceMonth || month > endMonth) continue;
      const group = String(rec[groupField] ?? "").trim() || "Unknown";
      const category = String(rec[categoryField] ?? "").trim() || "Unknown";
      const key = `${month}\u0000${group}\u0000${category}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  if (unreadable > 0) console.warn(`311: skipped ${unreadable} rows with an unreadable date`);
  return [...counts].map(([key, n]) => {
    const [month, group, category] = key.split("\u0000");
    return { month, group, category, n };
  });
}
