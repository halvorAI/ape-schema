// The verdict on one APE event: JSON Schema for the version it says it is, then the card-number rule
// in docs/FIELDS.md. Shared by `npm test` and `npm run validate`.
import { readFileSync } from 'node:fs';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

export const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));

export const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats(ajv);
export const validate01 = ajv.compile(read('ape/v0.1.json'));
export const validate02 = ajv.compile(read('ape/v0.2.json'));
export const validate03 = ajv.compile(read('ape/v0.3.json'));

// The free-text fields, exactly as docs/FIELDS.md lists them.
function freeText(event) {
  const at = (a, b) => (typeof event[a]?.[b] === 'string' ? [[`${a}.${b}`, event[a][b]]] : []);
  const labels = event.labels && typeof event.labels === 'object' ? event.labels : {};
  return [
    ...at('payment', 'description'),
    ...at('payment', 'category'),
    ...at('payment', 'failure_reason'),
    ...at('instruction', 'summary'),
    ...at('agent', 'name'),
    ...at('owner', 'display_name'),
    ...at('payee', 'name'),
    ...at('payee', 'website'),
    ...at('payee', 'resource_url'),
    ...at('delivery', 'summary'),
    ...at('report', 'summary'),
    ...Object.keys(labels).map((k) => ['labels (key)', k]),
    ...Object.entries(labels).filter(([, v]) => typeof v === 'string').map(([k, v]) => [`labels.${k}`, v]),
  ];
}

function luhn(digits) {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = digits.charCodeAt(digits.length - 1 - i) - 48;
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

function containsPan(text) {
  return (text.match(/\d(?:[ -]?\d)*/g) ?? []).some((run) => {
    const digits = run.replace(/[ -]/g, '');
    return digits.length >= 13 && digits.length <= 19 && luhn(digits);
  });
}

/** 'valid', or the first rule an event breaks: 'schema' or 'pan'. */
export function verdict(event) {
  const validate =
    event.ape_version === '0.3' ? validate03 : event.ape_version === '0.2' ? validate02 : validate01;
  if (!validate(event)) return { result: 'schema', why: ajv.errorsText(validate.errors) };
  const hit = freeText(event).find(([, text]) => containsPan(text));
  if (hit) return { result: 'pan', why: `card number in ${hit[0]}` };
  return { result: 'valid' };
}
