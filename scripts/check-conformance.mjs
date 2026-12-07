// Checks the conformance cases, the examples and the test vectors against ape/v0.1.json (v0.2
// examples against ape/v0.2.json) and
// the card-number rule in docs/FIELDS.md. Run with `npm test`.
import { readFileSync, readdirSync } from 'node:fs';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { compactVerify, importJWK } from 'jose';

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));

const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats(ajv);
const validate01 = ajv.compile(read('ape/v0.1.json'));
const validate02 = ajv.compile(read('ape/v0.2.json'));
const validate03 = ajv.compile(read('ape/v0.3.json'));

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
function verdict(event) {
  const validate =
    event.ape_version === '0.3' ? validate03 : event.ape_version === '0.2' ? validate02 : validate01;
  if (!validate(event)) return { result: 'schema', why: ajv.errorsText(validate.errors) };
  const hit = freeText(event).find(([, text]) => containsPan(text));
  if (hit) return { result: 'pan', why: `card number in ${hit[0]}` };
  return { result: 'valid' };
}

// RFC 8785, as the TypeScript SDK's canonicalize.
function canonicalize(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(',')}]`;
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalize(value[k])}`).join(',')}}`;
}

const failures = [];
let passed = 0;
const check = (ok, label) => (ok ? passed++ : failures.push(label));

for (const c of read('conformance/events.json').cases) {
  const v = verdict(c.event);
  const expected = c.expect === 'valid' ? 'valid' : c.rule;
  check(v.result === expected, `events.json ${c.name}: expected ${expected}, got ${v.result}${v.why ? ` (${v.why})` : ''}`);
}

for (const file of readdirSync(new URL('../examples', import.meta.url)).filter((f) => f.endsWith('.json'))) {
  const v = verdict(read(`examples/${file}`));
  check(v.result === 'valid', `examples/${file}: ${v.result} (${v.why})`);
}

const sign = read('conformance/sign-vector.json');
check(canonicalize(sign.event) === sign.canonical_jcs, 'sign-vector.json: canonical form differs');
try {
  const [header, , signature] = sign.sig.split('.');
  const payload = Buffer.from(sign.canonical_jcs, 'utf8').toString('base64url');
  const { protectedHeader } = await compactVerify(
    `${header}.${payload}.${signature}`,
    await importJWK(sign.public_jwk, 'EdDSA'),
    { algorithms: ['EdDSA'] },
  );
  check(
    protectedHeader.typ === 'ape+jws' && protectedHeader.ape === '0.1' && protectedHeader.kid === sign.event.source.id,
    'sign-vector.json: header does not match the spec',
  );
} catch (err) {
  check(false, `sign-vector.json: signature does not verify (${err.message})`);
}

const jcs = read('conformance/jcs-vectors.json');
const view = new DataView(new ArrayBuffer(8));
for (const { bits, expected } of jcs.numbers) {
  view.setBigUint64(0, BigInt(`0x${bits}`));
  check(canonicalize(view.getFloat64(0)) === expected, `jcs-vectors.json number ${bits}`);
}
jcs.objects.forEach(({ json, expected }, i) => check(canonicalize(JSON.parse(json)) === expected, `jcs-vectors.json object ${i}`));

if (failures.length > 0) {
  console.error(`${failures.length} failed, ${passed} passed:\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(`All ${passed} conformance checks passed.`);

/** The event without the v0.3 optional fields, which a 0.1 or 0.2 event may not carry. */
function withoutV03Fields(event) {
  const { stream_id, seq, prev_hash, ...source } = event.source;
  const { payment_addresses, ...agent } = event.agent;
  const out = { ...event, source, agent };
  if (event.payment) {
    const { join_key, settled_at, settled_at_source, ...payment } = event.payment;
    out.payment = payment;
  }
  return out;
}

for (const file of readdirSync(new URL('../examples', import.meta.url)).filter((f) => f.endsWith('.json') && !f.includes('.v0.2.'))) {
  const event = { ...withoutV03Fields(read(`examples/${file}`)), ape_version: '0.2' };
  if (!validate02(event)) {
    console.error(`examples/${file} as 0.2: ${ajv.errorsText(validate02.errors)}`);
    process.exitCode = 1;
  }
}
{
  const mixed = { ...read('examples/x402-settled.json'), source: { ...read('examples/x402-settled.json').source, perspective: 'payer' } };
  if (validate01(mixed)) {
    console.error('a 0.1 event with source.perspective passed ape/v0.1.json');
    process.exitCode = 1;
  }
}

{
  // v0.3: leaving out a gap, or a malformed thumbprint, fails v0.3 but not v0.2.
  const seller = read('examples/x402-settled-payee-observed.v0.3.json');
  const undeclared = { ...seller, attribution_gaps: seller.attribution_gaps.filter((g) => g.field !== 'owner') };
  const badThumbprint = { ...seller, agent: { ...seller.agent, key_thumbprint: 'not-a-thumbprint' } };
  for (const [name, event] of [['undeclared owner gap', undeclared], ['malformed thumbprint', badThumbprint]]) {
    if (validate03(event)) {
      console.error(`v0.3 accepted an event with an ${name}`);
      process.exitCode = 1;
    }
  }
  if (!validate02({ ...withoutV03Fields(undeclared), ape_version: '0.2' })) {
    console.error('v0.2 refused an event that is valid under v0.2');
    process.exitCode = 1;
  }
}

{
  // v0.3 optional fields: their rules hold, and a 0.2 event may not carry them.
  const payer = read('examples/stablecoin-settled-payer-side.v0.3.json');
  const src = payer.source;
  const { prev_hash, ...noPrev } = src;
  const { seq, ...noSeq } = src;
  const { settled_at_source, ...noSource } = payer.payment;
  const broken = [
    ['seq without prev_hash', { ...payer, source: noPrev }],
    ['stream_id without seq', { ...payer, source: noSeq }],
    ['prev_hash at seq 1', { ...payer, source: { ...src, seq: 1 } }],
    ['settled_at without its source', { ...payer, payment: noSource }],
    ['malformed join_key', { ...payer, payment: { ...payer.payment, join_key: 'X402 nonce' } }],
    ['an x402 join_key on a stablecoin payment', { ...payer, payment: { ...payer.payment, join_key: 'x402:eip155:8453:0xab' } }],
    ['a bank join_key on a stablecoin payment', { ...payer, payment: { ...payer.payment, join_key: 'bank:E2E-1' } }],
    ['a card join_key on an x402 payment', (() => { const e = read('examples/x402-settled-payee-observed.v0.3.json'); return { ...e, payment: { ...e.payment, join_key: 'card:583012' } }; })()],
  ];
  for (const [name, event] of broken) {
    if (validate03(event)) {
      console.error(`v0.3 accepted an event with ${name}`);
      process.exitCode = 1;
    }
  }
  if (validate02({ ...payer, ape_version: '0.2' })) {
    console.error('v0.2 accepted an event that uses v0.3 fields');
    process.exitCode = 1;
  }
}
