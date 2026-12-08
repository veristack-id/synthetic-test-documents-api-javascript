/**
 * Veristack synthetic document APIs: fictional, watermarked-until-finalized test documents for QA.
 *
 *   GET    /synthetic/templates                     list templates (country, type, q, page, per_page)
 *   GET    /synthetic/templates/facets              countries and types, with counts
 *   GET    /synthetic/templates/{slug}              a template's form: sections, fields, designs
 *   POST   /synthetic/generate                      start a watermarked preview (CHARGED)
 *   GET    /synthetic/generate/{job_id}             job status: pending -> running -> done | error
 *   POST   /synthetic/generate/{job_id}/finalize    unwatermarked file (free, safe to retry)
 *   GET    /synthetic/balance                       balance, price per document
 *   GET    /synthetic/saved[/{id}[/image]]          your saved documents
 *   DELETE /synthetic/saved/{id}
 */
import { VeristackCore } from "./core.js";

export { VeristackError } from "./core.js";
export * from "./shared/fields.js";

const enc = encodeURIComponent;

export class Veristack extends VeristackCore {
  /** -> { data: Template[], current_page, last_page, per_page, total } */
  listTemplates({ country, type, q, page, per_page } = {}) {
    return this.request("GET", "/synthetic/templates", { query: { country, type, q, page, per_page } });
  }

  /** Every page of listTemplates, as one array. */
  async allTemplates(filters = {}) {
    const all = [];
    for (let page = 1; ; page++) {
      const res = await this.listTemplates({ ...filters, page, per_page: 200 });
      all.push(...res.data);
      if (page >= res.last_page) return all;
    }
  }

  /** -> { countries: [{value, count}], types: [{value, label, count}] } */
  templateFacets() {
    return this.request("GET", "/synthetic/templates/facets");
  }

  /** -> { id, title, slug, type, country, available, price_usd, sections[], fields[], designs[] } */
  getTemplate(slug) {
    return this.request("GET", `/synthetic/templates/${enc(slug)}`);
  }

  /**
   * Start a watermarked preview. CHARGED every call, including corrections and duplicates.
   * -> { job_id, status, hold_expires, charged_usd, duplicate? }
   */
  generate({ template, fields, design_id, replaces_job_id }) {
    return this.request("POST", "/synthetic/generate", { json: { template, fields, design_id, replaces_job_id } });
  }

  /** -> { job_id, status, preview_url?, download_url?, watermarked, finalized, error? } */
  getJob(jobId) {
    return this.request("GET", `/synthetic/generate/${enc(jobId)}`);
  }

  /** Poll every 3-5 s (as the docs advise) until the job is done or errored. */
  async waitForJob(jobId, { intervalMs = 4000, timeoutMs = 180_000, onTick } = {}) {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      const job = await this.getJob(jobId);
      onTick?.(job);
      if (job.status === "done" || job.status === "error") return job;
      if (Date.now() > deadline) throw new Error(`Job ${jobId} still "${job.status}" after ${timeoutMs / 1000}s`);
      await new Promise((r) => setTimeout(r, intervalMs));
    }
  }

  /** -> { job_id, download_url, already? }. Job status must be "done"; finalize before hold_expires. */
  finalize(jobId) {
    return this.request("POST", `/synthetic/generate/${enc(jobId)}/finalize`);
  }

  /** -> { balance_usd, price_per_document_usd, documents_affordable, unmetered } */
  balance() {
    return this.request("GET", "/synthetic/balance");
  }

  /** -> { data: [{ id, job_id, template, template_title, country, clean, created_at, expires_at, thumb }], limit } */
  listSaved() {
    return this.request("GET", "/synthetic/saved");
  }

  /** -> { id, job_id, template, design_id, clean, fields } */
  getSaved(id) {
    return this.request("GET", `/synthetic/saved/${enc(id)}`);
  }

  /** The saved image as a Buffer (the clean file once finalized). */
  savedImage(id) {
    return this.download(`${this.baseUrl}/synthetic/saved/${enc(id)}/image`);
  }

  deleteSaved(id) {
    return this.request("DELETE", `/synthetic/saved/${enc(id)}`);
  }
}
