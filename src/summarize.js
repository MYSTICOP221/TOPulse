import Anthropic from "@anthropic-ai/sdk";

const SYSTEM = `You summarize changes in Toronto open data for residents.
Use only the numbers in the JSON you are given. Do not invent figures or causes.
Do not suggest causes such as weather or policy unless the JSON states them.
Where a figure is marked suppressed, say the count was too small to report, and do not estimate it.
Write 4 to 6 short bullet points, then one line starting with "Limitations:" that repeats the coverage notes you are given.`;

export function buildPrompt(trends, sourceLabel, coverageNote) {
  const top = trends.groups.filter((g) => g.pct !== null).slice(0, 5);
  const bottom = trends.groups.filter((g) => g.pct !== null).slice(-5).reverse();
  const payload = {
    source: sourceLabel,
    comparisonWindow: `${trends.windowMonths} months ending ${trends.endMonth}, compared with the same months a year earlier`,
    minimumCountShown: trends.minCount,
    citywide: trends.citywide,
    largestIncreases: top,
    largestDecreases: bottom,
    suppressedGroups: trends.groups.filter((g) => g.pct === null).map((g) => g.group),
    coverageNote,
  };
  return `Summarize what changed. Data:\n${JSON.stringify(payload, null, 2)}`;
}

export async function summarize(trends, sourceLabel, coverageNote) {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set, so the AI summary is unavailable");
  const client = new Anthropic();
  const res = await client.messages.create({
    model: process.env.TORONTO_MODEL ?? "claude-haiku-5-5",
    max_tokens: 1024,
    system: SYSTEM,
    messages: [{ role: "user", content: buildPrompt(trends, sourceLabel, coverageNote) }],
  });
  const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
  if (!text) throw new Error(`empty summary (stop_reason: ${res.stop_reason})`);
  return text;
}
