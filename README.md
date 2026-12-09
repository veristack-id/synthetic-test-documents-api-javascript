# Synthetic test ID document API for Node.js: generate fake IDs and passports for KYC testing

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
![Node.js 20+](https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white)
[![API docs](https://img.shields.io/badge/docs-veristack.id-155737)](https://veristack.id/docs?utm_source=github&utm_medium=readme&utm_campaign=synthetic-test-documents-api-javascript&utm_content=badge#synthetic)

[![Sign in with GitHub to get a free API key](https://img.shields.io/badge/Free%20API%20key-Sign%20in%20with%20GitHub%20%E2%86%92-155737?style=for-the-badge&logo=github&logoColor=white)](https://veristack.id/api/v1/auth/github?source=gh-synth-js&next=/account)

**New to Veristack?** [Sign in with GitHub](https://veristack.id/api/v1/auth/github?source=gh-synth-js&next=/account) and your API key and free starting balance are ready in your account.

Zero-dependency Node.js 20+ client and runnable ES module examples for the [Veristack synthetic document generation API](https://veristack.id/apis/synthetic-document-generation?utm_source=github&utm_medium=readme&utm_campaign=synthetic-test-documents-api-javascript&utm_content=intro), built on the global `fetch`. Browse templates, call `generate()` for a clearly fictional, watermarked preview, poll it with `waitForJob()` and `finalize()` the file you want. Use it to feed passports, ID cards and driver's licenses into your identity verification flows and test suites without real personal data. A local browser demo is included.

Looking for the Python version? See [synthetic-test-documents-api-python](https://github.com/veristack-ai/synthetic-test-documents-api-python).

**[Get an API key](https://veristack.id/get-api-key?utm_source=github&utm_medium=readme&utm_campaign=synthetic-test-documents-api-javascript&utm_content=quicklinks)** |
**[API reference](https://veristack.id/docs?utm_source=github&utm_medium=readme&utm_campaign=synthetic-test-documents-api-javascript&utm_content=quicklinks#synthetic)** |
**[Try it in the browser](https://veristack.id/playground?utm_source=github&utm_medium=readme&utm_campaign=synthetic-test-documents-api-javascript&utm_content=quicklinks)** |
**[Step-by-step guide](https://veristack.id/guides/generate-synthetic-test-ids?utm_source=github&utm_medium=readme&utm_campaign=synthetic-test-documents-api-javascript&utm_content=quicklinks)**

> **Test data only.** Every generated document is clearly fictional and watermarked until finalized. It is meant for building and testing identity verification flows. Never present it as a real identity document.

| Endpoint | What it does | Cost | Client method |
|---|---|---|---|
| `GET /synthetic/templates` | Lists templates (filters: `country`, `type`, `q`, `page`, `per_page`) | free | `listTemplates()`, `allTemplates()` |
| `GET /synthetic/templates/facets` | Countries and types, with counts | free | `templateFacets()` |
| `GET /synthetic/templates/{slug}` | The template's form: sections, fields, designs | free | `getTemplate(slug)` |
| `POST /synthetic/generate` | Starts a watermarked preview | **charged** | `generate({template, fields, design_id?, replaces_job_id?})` |
| `GET /synthetic/generate/{job_id}` | Job status: `pending` -> `running` -> `done` / `error` | free | `getJob(id)`, `waitForJob(id)` |
| `POST /synthetic/generate/{job_id}/finalize` | The unwatermarked file | free | `finalize(id)` |
| `GET /synthetic/balance` | Balance and price per document | free | `balance()` |
| `GET` / `DELETE /synthetic/saved[/{id}[/image]]` | Your saved documents | free | `listSaved()`, `getSaved()`, `savedImage()`, `deleteSaved()` |

## Setup

Get your API key from your [Veristack account](https://veristack.id/api/v1/auth/github?source=gh-synth-js&next=/account) (sign in with GitHub), then set it in `.env`.

```bash
cp .env.example .env     # set VERISTACK_API_KEY
```

## Command-line flow

```bash
npm run browse                                  # types, countries, first templates
npm run browse -- --country Germany --type passport

npm run template -- ssn                         # the form, plus out/ssn.fields.json to edit

npm run generate -- ssn                         # dry run: validates and shows what would be sent (free)
npm run generate -- ssn --yes --fields out/ssn.fields.json        # charged -> out/<job>-preview.jpg
npm run generate -- --finalize-job <job_id>                        # free -> out/<job>-final.jpg
npm run generate -- ssn --yes --fields fixed.json --replaces <job_id>   # correct a preview (charged)

npm run saved                                   # balance + saved documents
npm run saved -- --get 12 | --image 12 | --delete 12
```

In a fields file, an image field can name a file, for example `"signature_data": "@sig.png"`.
The script turns it into the required `data:image/png;base64,...` URI.

`generate` only spends money with `--yes`. Before that, it checks your values against the
template (required fields, select options, image format), so you don't pay for a mistake.

## Browser demo

The demo runs with your own key. If you do not have one yet, you can [get a free API key by signing in with GitHub](https://veristack.id/api/v1/auth/github?source=gh-synth-js&next=/account).

```bash
npm run web       # http://localhost:3033
```

- **Templates:** filter by country, type and text, page through results, and hide "coming soon" templates.
- **Studio:** choose a design from its preview pictures, then fill the form, which follows the template's sections and field widths. "Fill sample values" fills it for you. The page checks your values first, asks you to confirm the charge, then polls the job, shows the watermarked preview and lets you finalize and download. After a preview, you can tick **This corrects my last preview** to send `replaces_job_id`.
- **Saved documents:** shows thumbnails, the field values each document was generated from, a link to open the image, and a delete button.

The browser only talks to `web/server.js`, which adds `X-API-Key` and forwards the synthetic
endpoints. The form helpers in `src/shared/fields.js` (`demoFields`, `validateFields`,
`fieldsBySection`) are shared with the CLI and served to the page at `/lib/fields.js`.

## Using the client

```js
import { Veristack, demoFields, validateFields } from "./src/veristack.js";

const vs = new Veristack({ apiKey: process.env.VERISTACK_API_KEY });
const t = await vs.getTemplate("ssn");
const fields = { ...demoFields(t), name: "Test Person" };
if (validateFields(t, fields).length) throw new Error("fix fields first");

const job = await vs.generate({ template: t.slug, fields });   // charged
const done = await vs.waitForJob(job.job_id);
if (done.status === "done") {
  const { download_url } = await vs.finalize(job.job_id);      // free
  const file = await vs.download(download_url);                // Buffer
}
```

## Rules from the docs

- **Every preview is charged**, including corrections (`replaces_job_id`). If the request is rejected, you are refunded. Finalizing is free.
- Sending the same template, design and fields within 10 minutes returns the existing job with `"duplicate": true`, and that request is **still charged**. After a timeout, poll the job you have before you retry.
- Poll every 3-5 seconds. Most previews finish in under a minute.
- Finalize before `hold_expires`. Finalizing is safe to retry: a repeat call returns the same `download_url` with `"already": true`.
- `preview_url` and `download_url` are temporary, so download the finished file and store it yourself.
- Errors: `402 insufficient_funds`, `404 template_not_found` / `job_not_found`, `422 missing_fields` / `invalid_fields` (the body lists them), `409 job_not_ready` / `hold_released`, `429 rate_limited` (with `retry_after`) / `concurrency_limit`, `503 generation_unavailable` / `finalize_disabled`.

## Learn more

- [Product page](https://veristack.id/apis/synthetic-document-generation?utm_source=github&utm_medium=readme&utm_campaign=synthetic-test-documents-api-javascript&utm_content=learn-more)
- [Guide: Generate synthetic test IDs](https://veristack.id/guides/generate-synthetic-test-ids?utm_source=github&utm_medium=readme&utm_campaign=synthetic-test-documents-api-javascript&utm_content=learn-more)
- [KYC testing with synthetic documents](https://veristack.id/use-cases/kyc-testing-synthetic-documents?utm_source=github&utm_medium=readme&utm_campaign=synthetic-test-documents-api-javascript&utm_content=learn-more)
- [Pricing](https://veristack.id/pricing?utm_source=github&utm_medium=readme&utm_campaign=synthetic-test-documents-api-javascript&utm_content=learn-more)
- [API reference](https://veristack.id/docs?utm_source=github&utm_medium=readme&utm_campaign=synthetic-test-documents-api-javascript&utm_content=learn-more#synthetic)

## Other Veristack examples

| API | JavaScript | Python | Go | Ruby |
|---|---|---|---|---|
| Face recognition | [JavaScript](https://github.com/veristack-ai/face-recognition-api-javascript) | [Python](https://github.com/veristack-ai/face-recognition-api-python) | [Go](https://github.com/veristack-ai/face-recognition-api-go) | [Ruby](https://github.com/veristack-ai/face-recognition-api-ruby) |
| Face liveness | [JavaScript](https://github.com/veristack-ai/face-liveness-api-javascript) | [Python](https://github.com/veristack-ai/face-liveness-api-python) | [Go](https://github.com/veristack-ai/face-liveness-api-go) | [Ruby](https://github.com/veristack-ai/face-liveness-api-ruby) |
| ID document verification | [JavaScript](https://github.com/veristack-ai/id-document-verification-api-javascript) | [Python](https://github.com/veristack-ai/id-document-verification-api-python) | [Go](https://github.com/veristack-ai/id-document-verification-api-go) | [Ruby](https://github.com/veristack-ai/id-document-verification-api-ruby) |
| Document liveness | [JavaScript](https://github.com/veristack-ai/document-liveness-api-javascript) | [Python](https://github.com/veristack-ai/document-liveness-api-python) | [Go](https://github.com/veristack-ai/document-liveness-api-go) | [Ruby](https://github.com/veristack-ai/document-liveness-api-ruby) |
| Synthetic test documents | **this repo** | [Python](https://github.com/veristack-ai/synthetic-test-documents-api-python) | [Go](https://github.com/veristack-ai/synthetic-test-documents-api-go) | [Ruby](https://github.com/veristack-ai/synthetic-test-documents-api-ruby) |

## About Veristack

[Veristack](https://veristack.id/?utm_source=github&utm_medium=readme&utm_campaign=synthetic-test-documents-api-javascript&utm_content=about) provides developer APIs for face recognition, face liveness,
ID document verification and synthetic test documents, all behind one API key.
Questions or integration help: [veristack.id](https://veristack.id/?utm_source=github&utm_medium=readme&utm_campaign=synthetic-test-documents-api-javascript&utm_content=contact).

Ready to build? [Get your free API key with GitHub](https://veristack.id/api/v1/auth/github?source=gh-synth-js&next=/account) and run the examples above.
