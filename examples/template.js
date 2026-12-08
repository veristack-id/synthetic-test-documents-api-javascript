// Show one template's form and write a starter fields file you can edit (free).
// Usage: node examples/template.js <slug>
// Writes out/<slug>.fields.json, ready for: node examples/generate.js <slug> --fields out/<slug>.fields.json
import { mkdirSync, writeFileSync } from "node:fs";
import { client, run } from "../src/env.js";
import { demoFields, fieldsBySection } from "../src/veristack.js";

run(async () => {
  const slug = process.argv[2];
  if (!slug) {
    console.error("Usage: node examples/template.js <slug>   (find slugs with examples/browse.js)");
    process.exit(1);
  }
  const vs = client();
  const t = await vs.getTemplate(slug);

  console.log(`${t.title}  (${t.type_label}, ${t.country})`);
  console.log(`Available: ${t.available ? "yes" : "no (coming soon)"} | $${t.price_usd} per preview`);

  for (const s of fieldsBySection(t)) {
    console.log(`\n[${s.title}]`);
    for (const f of s.fields) {
      const extra = [
        f.input === "select" && `options: ${f.options.map((o) => o.value).join(" | ")}`,
        f.input === "image" && "base64 data URI",
        f.format && `format ${f.format}`,
        (f.example ?? f.placeholder) && `e.g. ${f.example ?? f.placeholder}`,
      ].filter(Boolean).join(" | ");
      console.log(`  ${f.required ? "*" : " "} ${f.name.padEnd(26)} ${f.label}${extra ? `  (${extra})` : ""}`);
    }
  }

  if (t.designs?.length) {
    console.log("\nDesigns (use --design <id>):");
    for (const d of t.designs) console.log(`  ${String(d.id).padEnd(6)} ${d.name}${d.is_default ? "  (default)" : ""}`);
  }

  mkdirSync("out", { recursive: true });
  const file = `out/${t.slug}.fields.json`;
  writeFileSync(file, JSON.stringify(demoFields(t, { allFields: true }), null, 2));
  console.log(`\n* = required. Starter values written to ${file}. Edit it, then:`);
  console.log(`  node examples/generate.js ${t.slug} --fields ${file}`);
});
