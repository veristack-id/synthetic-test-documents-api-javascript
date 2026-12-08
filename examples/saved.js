// Your saved synthetic documents and balance (free).
// Usage:
//   node examples/saved.js                 list + balance
//   node examples/saved.js --get 12        field values it was generated from
//   node examples/saved.js --image 12      save the image to out/saved-12.jpg
//   node examples/saved.js --delete 12
import { mkdirSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { client, run, show } from "../src/env.js";

const { values: args } = parseArgs({
  options: { get: { type: "string" }, image: { type: "string" }, delete: { type: "string" } },
});

run(async () => {
  const vs = client();

  if (args.get) return show(`GET /synthetic/saved/${args.get}`, await vs.getSaved(args.get));
  if (args.image) {
    mkdirSync("out", { recursive: true });
    writeFileSync(`out/saved-${args.image}.jpg`, await vs.savedImage(args.image));
    return console.log(`Saved to out/saved-${args.image}.jpg`);
  }
  if (args.delete) return show(`DELETE /synthetic/saved/${args.delete}`, await vs.deleteSaved(args.delete));

  const bal = await vs.balance();
  console.log(`Balance $${bal.balance_usd} | $${bal.price_per_document_usd}/document | covers ${bal.documents_affordable}${bal.unmetered ? " | unmetered key" : ""}`);

  const { data, limit } = await vs.listSaved();
  console.log(`\nSaved documents (${data.length}/${limit}):`);
  if (!data.length) console.log("  none yet. Run examples/generate.js");
  for (const d of data) {
    console.log(`  #${String(d.id).padEnd(5)} ${(d.template_title ?? d.template).padEnd(32)} ${d.clean ? "final  " : "preview"}  ${String(d.created_at).slice(0, 16).replace("T", " ")}  expires ${String(d.expires_at ?? "-").slice(0, 10)}`);
  }
});
