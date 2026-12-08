// Veristack paths the demo proxy forwards. Anything else gets a 404.
export const ALLOWED = [
  /^\/synthetic\/templates$/,
  /^\/synthetic\/templates\/facets$/,
  /^\/synthetic\/templates\/[\w-]+$/,
  /^\/synthetic\/generate$/,
  /^\/synthetic\/generate\/[\w-]+(\/finalize)?$/,
  /^\/synthetic\/balance$/,
  /^\/synthetic\/saved(\/\d+(\/image)?)?$/,
];
