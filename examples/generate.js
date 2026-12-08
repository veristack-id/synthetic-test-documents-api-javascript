// Generate a synthetic test document: validate -> generate (CHARGED) -> poll -> save preview -> finalize.
//
// Usage:
//   node examples/generate.js <slug>                          dry run: shows what would be sent and the cost
//   node examples/generate.js <slug> --yes                    generate with sample values
//   node examples/generate.js <slug> --yes --fields f.json    your values (see examples/template.js)
//   node examples/generate.js <slug> --yes --design 820 --finalize
//   node examples/generate.js <slug> --yes --fields fixed.json --replaces <job_id>   correct a preview
//   node examples/generate.js --finalize-job <job_id>         finalize an earlier job (free)
//
// Image fields in --fields can be a file path ("@signature.png"), which is converted to a data URI.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { extname } from "node:path";
import { parseArgs } from "node:util";
import { client, run, show } from "../src/env.js";
import { demoFields, validateFields } from "../src/veristack.js";

const { values: args, positionals } = parseArgs({
  options: {
    fields: { type: "string" },
    design: { type: "string" },
    replaces: { type: "string" },
    yes: { type: "boolean", default: false },
    finalize: { type: "boolean", default: false },
    "finalize-job": { type: "string" },
  },
  allowPositionals: true,
});

/** "@path.png" values -> data URIs. */
function loadFields(file) {
  const raw = JSON.parse(readFileSync(file, "utf8"));
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === "string" && v.startsWith("@")) {
      const mime = extname(v).toLowerCase() === ".png" ? "image/png" : "image/jpeg";
      raw[k] = `data:${mime};base64,${readFileSync(v.slice(1)).toString("base64")}`;
    }
  }
  return raw;
}

run(async () => {
  const vs = client();
  mkdirSync("out", { recursive: true });

  if (args["finalize-job"]) return finalize(vs, args["finalize-job"]);

  const slug = positionals[0];
  if (!slug) {
    console.error("Usage: node examples/generate.js <slug> [--yes] [--fields f.json] [--design id] [--finalize]");
    process.exit(1);
  }

  const template = await vs.getTemplate(slug);
  if (!template.available) throw new Error(`${slug} is not available yet (coming soon).`);
  const fields = args.fields ? loadFields(args.fields) : demoFields(template);

  // Validate locally first: a rejected request is refunded, but a wrong-but-valid one is not.
  const problems = validateFields(template, fields);
  if (problems.length) {
    console.error("Fix these fields first:\n  " + problems.join("\n  "));
    process.exit(1);
  }

  const bal = await vs.balance();
  console.log(`${template.title} | $${bal.price_per_document_usd} per preview | balance $${bal.balance_usd}${bal.unmetered ? " (unmetered)" : ""}`);

  if (!args.yes) {
    show("Dry run: fields that would be sent", fields);
    console.log("\nNothing was charged. Add --yes to generate.");
    return;
  }

  const job = await vs.generate({
    template: slug,
    fields,
    design_id: args.design ? Number(args.design) : undefined,
    replaces_job_id: args.replaces,
  });
  console.log(`\nJob ${job.job_id}${job.duplicate ? " (duplicate of a recent identical request)" : ""} | charged $${job.charged_usd} | finalize before ${job.hold_expires}`);

  let last = "";
  const done = await vs.waitForJob(job.job_id, {
    onTick: (j) => j.status !== last && console.log(`  ${(last = j.status)}`),
  });
  if (done.status === "error") throw new Error(`Generation failed: ${done.error}`);

  const preview = `out/${job.job_id}-preview.jpg`;
  writeFileSync(preview, await vs.download(done.preview_url));
  console.log(`Watermarked preview -> ${preview}`);

  if (args.finalize) await finalize(vs, job.job_id);
  else console.log(`\nCheck the preview, then finalize (free):\n  node examples/generate.js --finalize-job ${job.job_id}`);
});

async function finalize(vs, jobId) {
  const res = await vs.finalize(jobId);
  const file = `out/${jobId}-final.jpg`;
  writeFileSync(file, await vs.download(res.download_url));
  console.log(`Finalized${res.already ? " (already was)" : ""} -> ${file}`);
  console.log("Download links are temporary; keep your own copy.");
}
