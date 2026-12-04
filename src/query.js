// Builds the datastore SQL. Identifiers are quoted and checked, values are validated, so user input never reaches the SQL text.
const RESOURCE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function quoteIdent(name) {
  if (typeof name !== "string" || !name) throw new Error("field name must be a non-empty string");
  return `"${name.replace(/"/g, '""')}"`;
}

export function buildMonthlySql({ resourceId, dateField, groupField, categoryField, since }) {
  if (!RESOURCE_ID.test(resourceId)) throw new Error("invalid resource id");
  if (!ISO_DATE.test(since)) throw new Error("since must be YYYY-MM-DD");
  const d = `CAST(${quoteIdent(dateField)} AS timestamp)`;
  return [
    `SELECT to_char(${d}, 'YYYY-MM') AS month,`,
    `${quoteIdent(groupField)} AS grp,`,
    `${quoteIdent(categoryField)} AS category,`,
    `COUNT(*) AS n`,
    `FROM ${quoteIdent(resourceId)}`,
    `WHERE ${d} >= '${since}'`,
    `GROUP BY 1, 2, 3`,
  ].join(" ");
}
