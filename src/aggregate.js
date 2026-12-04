// Turns monthly counts into trend numbers. Pure functions, so they're easy to test.
// Rows look like: { month: "2026-05", group: "Ward 1", category: "Pothole", n: 12 }

export function shiftMonth(ym, delta) {
  const [y, m] = ym.split("-").map(Number);
  const total = y * 12 + (m - 1) + delta;
  const year = Math.floor(total / 12);
  const month = (total % 12) + 1;
  return `${year}-${String(month).padStart(2, "0")}`;
}

// The most recent complete month, i.e. the month before the current calendar month.
export function latestCompleteMonth(today = new Date()) {
  const ym = `${today.getUTCFullYear()}-${String(today.getUTCMonth() + 1).padStart(2, "0")}`;
  return shiftMonth(ym, -1);
}

export function monthlyTotals(rows) {
  const totals = new Map();
  for (const r of rows) totals.set(r.month, (totals.get(r.month) ?? 0) + r.n);
  return [...totals.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, n]) => ({ month, n }));
}

function sumWindow(rows, endMonth, windowMonths, keyOf) {
  const months = new Set();
  for (let i = 0; i < windowMonths; i++) months.add(shiftMonth(endMonth, -i));
  const sums = new Map();
  for (const r of rows) {
    if (!months.has(r.month)) continue;
    const key = keyOf(r);
    sums.set(key, (sums.get(key) ?? 0) + r.n);
  }
  return sums;
}

// Percent change, or null when either side is too small to report.
function change(current, prior, minCount) {
  if (current < minCount || prior < minCount) return { pct: null, suppressed: true };
  return { pct: Math.round(((current - prior) / prior) * 1000) / 10, suppressed: false };
}

export function computeTrends(rows, { endMonth, windowMonths = 3, minCount = 30 }) {
  const dataThroughMonth = rows.reduce(
    (latest, row) => row.month <= endMonth && row.month > latest ? row.month : latest,
    "",
  );
  const effectiveEndMonth = dataThroughMonth || endMonth;
  const priorEnd = shiftMonth(effectiveEndMonth, -12);
  const byGroupNow = sumWindow(rows, effectiveEndMonth, windowMonths, (r) => r.group);
  const byGroupPrior = sumWindow(rows, priorEnd, windowMonths, (r) => r.group);
  const groups = [...new Set([...byGroupNow.keys(), ...byGroupPrior.keys()])].map((group) => {
    const current = byGroupNow.get(group) ?? 0;
    const prior = byGroupPrior.get(group) ?? 0;
    return { group, current, prior, ...change(current, prior, minCount) };
  });

  // Category changes, inside each group, to explain what moved.
  const catNow = sumWindow(rows, effectiveEndMonth, windowMonths, (r) => `${r.group}\u0000${r.category}`);
  const catPrior = sumWindow(rows, priorEnd, windowMonths, (r) => `${r.group}\u0000${r.category}`);
  const categories = [...new Set([...catNow.keys(), ...catPrior.keys()])].map((key) => {
    const [group, category] = key.split("\u0000");
    const current = catNow.get(key) ?? 0;
    const prior = catPrior.get(key) ?? 0;
    return { group, category, current, prior, ...change(current, prior, minCount) };
  });

  const citywideNow = monthlyTotals(rows).filter((m) => m.month > shiftMonth(effectiveEndMonth, -windowMonths) && m.month <= effectiveEndMonth).reduce((s, m) => s + m.n, 0);
  const citywidePrior = monthlyTotals(rows).filter((m) => m.month > shiftMonth(priorEnd, -windowMonths) && m.month <= priorEnd).reduce((s, m) => s + m.n, 0);

  return {
    endMonth: effectiveEndMonth,
    dataThroughMonth: dataThroughMonth || null,
    windowMonths,
    minCount,
    citywide: { current: citywideNow, prior: citywidePrior, ...change(citywideNow, citywidePrior, minCount) },
    series: monthlyTotals(rows),
    groups: groups.sort((a, b) => (b.pct ?? -Infinity) - (a.pct ?? -Infinity)),
    categories,
  };
}
