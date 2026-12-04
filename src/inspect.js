#!/usr/bin/env node
// Prints the real column names for each source, so config.js can be checked before the dashboard runs.
import { SOURCES, CKAN_BASE } from "./config.js";
import { resolveResource, sampleRecords } from "./ckan.js";
import { csvHeaderForYear } from "./csv311.js";

function report(source, fields) {
  console.log(`configured: date="${source.dateField}" group="${source.groupField}" category="${source.categoryField}"`);
  const missing = [source.dateField, source.groupField, source.categoryField].filter((f) => !fields.includes(f));
  console.log(missing.length ? `MISSING, fix config.js: ${missing.join(", ")}` : "all configured columns found");
}

console.log(`Portal: ${CKAN_BASE}\n`);
for (const [key, source] of Object.entries(SOURCES)) {
  console.log(`== ${key}: ${source.label} (dataset "${source.slug}")`);
  try {
    if (source.format === "zip") {
      // Use the previous calendar year, which is complete.
      const year = new Date().getUTCFullYear() - 1;
      const { fields, sample } = await csvHeaderForYear(source.slug, year);
      console.log(`checked file: ${year} ZIP`);
      console.log(`columns: ${fields.join(" | ")}`);
      console.log(`sample: ${JSON.stringify(sample).slice(0, 300)}`);
      report(source, fields);
    } else {
      const id = await resolveResource(source.slug);
      const { fields, records } = await sampleRecords(id, 2);
      console.log(`resource id: ${id}`);
      console.log(`columns: ${fields.join(" | ")}`);
      console.log(`sample: ${JSON.stringify(records[0] ?? {}).slice(0, 300)}`);
      report(source, fields);
    }
  } catch (err) {
    console.log(`ERROR: ${err.message}`);
  }
  console.log("");
}
