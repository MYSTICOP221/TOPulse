import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SOURCES, MIN_COUNT, WINDOW_MONTHS } from "./config.js";
import { loadRows } from "./data.js";
import { computeTrends, latestCompleteMonth } from "./aggregate.js";
import { summarize } from "./summarize.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: "10kb" }));
app.use(express.static(path.resolve(here, "..", "public")));

const CACHE_MS = 6 * 3600_000;
const cache = new Map(); // key -> { at, value }

function cached(key, make) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return Promise.resolve(hit.value);
  return make().then((value) => {
    cache.set(key, { at: Date.now(), value });
    return value;
  });
}

function sourceKey(raw) {
  const key = String(raw ?? "311");
  if (!SOURCES[key]) throw Object.assign(new Error(`unknown source "${key}"`), { status: 400 });
  return key;
}

async function trendsFor(key) {
  return cached(`trends:${key}`, async () => {
    const rows = await loadRows(key);
    return computeTrends(rows, { endMonth: latestCompleteMonth(), windowMonths: WINDOW_MONTHS, minCount: MIN_COUNT });
  });
}

function fail(res, err) {
  const status = err.status ?? 502;
  console.error(err);
  res.status(status).json({ error: status === 502 ? "Upstream data request failed. Try again shortly." : err.message });
}

app.get("/healthz", (_req, res) => res.send("ok"));

app.get("/api/sources", (_req, res) => {
  res.json(Object.entries(SOURCES).map(([key, s]) => ({ key, label: s.label, coverageNote: s.coverageNote })));
});

app.get("/api/trends", async (req, res) => {
  try {
    const key = sourceKey(req.query.source);
    const trends = await trendsFor(key);
    res.json({
      source: key,
      label: SOURCES[key].label,
      coverageNote: SOURCES[key].coverageNote,
      dataMode: process.env.DATA_MODE ?? "live",
      aiSummaryAvailable: Boolean(process.env.ANTHROPIC_API_KEY),
      ...trends,
    });
  } catch (err) {
    fail(res, err);
  }
});

app.post("/api/summary", async (req, res) => {
  try {
    const key = sourceKey(req.body?.source);
    const text = await cached(`summary:${key}`, async () => {
      const trends = await trendsFor(key);
      return summarize(trends, SOURCES[key].label, SOURCES[key].coverageNote);
    });
    res.json({ source: key, summary: text });
  } catch (err) {
    fail(res, err.message?.includes("ANTHROPIC_API_KEY") ? Object.assign(err, { status: 503 }) : err);
  }
});

const port = Number(process.env.PORT ?? 3000);
app.listen(port, () => console.log(`Toronto trends running on port ${port}`));
