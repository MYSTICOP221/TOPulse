import { CKAN_BASE } from "./config.js";

const TIMEOUT_MS = 30_000;
const USER_AGENT = "topulse/1.0 (public dashboard; contact: you@example.com)";

// Every CKAN call is a POST with a JSON body, which avoids URL-length limits on long SQL.
async function action(name, params) {
  const res = await fetch(new URL(`/api/3/action/${name}`, CKAN_BASE), {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": USER_AGENT },
    body: JSON.stringify(params),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`CKAN ${name} failed with HTTP ${res.status}`);
  const body = await res.json();
  if (!body.success) throw new Error(`CKAN ${name} error: ${JSON.stringify(body.error ?? {}).slice(0, 300)}`);
  return body.result;
}

// All files attached to a dataset.
export async function listResources(slug) {
  const pkg = await action("package_show", { id: slug });
  return pkg.resources;
}

// Finds a datastore-backed resource for a dataset. Resource IDs can change, so they are looked up, not hard-coded.
export async function resolveResource(slug) {
  const resources = await listResources(slug);
  const usable = resources.filter((r) => r.datastore_active);
  const resource = usable.find((r) => /csv/i.test(r.format ?? "")) ?? usable[0];
  if (!resource) throw new Error(`no datastore resource found for dataset "${slug}"`);
  return resource.id;
}

export async function sampleRecords(resourceId, limit = 3) {
  const r = await action("datastore_search", { resource_id: resourceId, limit });
  return { fields: r.fields.map((f) => f.id), records: r.records };
}

export async function runSql(sql) {
  const r = await action("datastore_search_sql", { sql });
  return r.records;
}
