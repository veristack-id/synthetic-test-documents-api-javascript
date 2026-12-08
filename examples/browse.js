// Browse the template catalog (free).
// Usage: node examples/browse.js [--country Germany] [--type passport] [--q license] [--all]
import { parseArgs } from "node:util";
import { client, run } from "../src/env.js";

const { values: args } = parseArgs({
  options: {
    country: { type: "string" },
    type: { type: "string" },
    q: { type: "string" },
    all: { type: "boolean", default: false },
  },
});

run(async () => {
  const vs = client();
  const filters = { country: args.country, type: args.type, q: args.q };

  if (!args.country && !args.type && !args.q) {
    const facets = await vs.templateFacets();
    console.log("Document types:");
    for (const t of facets.types) console.log(`  ${String(t.count).padStart(4)}  ${t.value.padEnd(22)} ${t.label}`);
    console.log(`\nCountries: ${facets.countries.length} (${facets.countries.slice(0, 8).map((c) => c.value).join(", ")}, ...)`);
  }

  const list = args.all ? await vs.allTemplates(filters) : (await vs.listTemplates({ ...filters, per_page: 25 })).data;
  console.log(`\nTemplates${args.all ? "" : " (first 25, use --all for every page)"}:`);
  for (const t of list) {
    console.log(`  ${t.available ? "+" : "-"} ${t.slug.padEnd(40)} ${String(t.type_label).padEnd(20)} ${t.country}`);
  }
  console.log(`\n+ available   | coming soon`);
  console.log("Next: node examples/template.js <slug>");
});
