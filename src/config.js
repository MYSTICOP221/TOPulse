// Dataset slugs and column names. Confirm them with `npm run inspect` before relying on the output.
export const CKAN_BASE = process.env.CKAN_BASE ?? "https://ckan0.cf.opendata.inter.prod-toronto.ca";

export const SOURCES = {
  "311": {
    label: "311 service requests",
    slug: "311-service-requests-customer-initiated", // confirmed: the dataset exists
    format: "zip",                      // yearly ZIP files of CSV, not in the datastore
    dateField: "Creation Date",         // verify with inspect
    groupField: "Ward",                 // verify with inspect
    categoryField: "Service Request Type", // verify with inspect
    coverageNote:
      "The open 311 dataset covers only some divisions and about a third of all 311 contacts, and requests without a valid Toronto location are excluded.",
  },
  ttc: {
    label: "TTC subway delays",
    slug: "ttc-subway-delay-data",      // confirmed
    format: "dump",                     // downloaded as CSV from the datastore dump link
    dateField: "Date",                  // confirmed by inspect
    groupField: "Line",                 // confirmed by inspect
    categoryField: "Code",              // confirmed by inspect
    coverageNote:
      "TTC delay data records delays by line and cause code, not by neighbourhood. Multi-line events stay grouped as published; this is not a measure of service quality on its own.",
  },
};

// TTC line codes as they appear in the data, with readable names for display.
export const TTC_LINE_NAMES = {
  YU: "Line 1 Yonge-University",
  BD: "Line 2 Bloor-Danforth",
  SHP: "Line 4 Sheppard",
  SRT: "Line 3 Scarborough RT",
};

export const TTC_LINE_ALIASES = {
  YUS: "YU",
  "LINE 1": "YU",
  "YONGE UNIVERSITY LINE": "YU",
  "LINE 2": "BD",
  "LINE 2 - BLOOR DANFORT": "BD",
  "LINE 2 BLOOR-DANFORTH": "BD",
  "BLOOR DANFORTH": "BD",
};

export const MIN_COUNT = 30;        // minimum count for a stable percentage comparison
export const WINDOW_MONTHS = 3;     // comparison window
export const HISTORY_MONTHS = 27;   // months to load: window, prior year, and a margin
