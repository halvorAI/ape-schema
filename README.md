# Agent Payment Event (APE) v0.3

<p>
<a href="https://github.com/halvorAI/ape-schema/actions/workflows/conformance.yml"><img height="16" alt="Conformance" src="https://github.com/halvorAI/ape-schema/actions/workflows/conformance.yml/badge.svg"></a>
<a href="https://schema.halvorai.com/ape/v0.3.json"><img height="16" alt="JSON Schema 2020-12" src="https://img.shields.io/badge/JSON%20Schema-2020--12-4A6100?style=flat-square"></a>
<a href="https://github.com/halvorAI/ape-schema/blob/main/LICENSE"><img height="16" alt="License" src="https://img.shields.io/badge/license-Apache--2.0-4A6100?style=flat-square"></a>
<a href="https://github.com/halvorAI/ape-schema"><img height="16" alt="APE v0.3" src="https://img.shields.io/badge/APE-v0.3-C6F432?style=flat-square&labelColor=1C1C1C"></a>
</p>

An open, rail-neutral record of one AI agent payment: which agent paid, for whom, under which committed instruction, on which rail, and the network proofs that came with it.

It's for anyone who produces or receives agent payment records: agent wallets, agent cards, agentic checkout, payment processors, and the risk and compliance teams at the banks behind them. It is not tied to HalvorAI; we want the schema to be shared.

<p align="center"><img src="assets/figures/fields.svg" alt="One APE event inside a signed envelope. Header fields: ape_version, id, type, occurred_at, environment. Who paid: agent and owner (required), instruction. What was paid: payment and payee (required), instrument. Proof: source (required, who signed) and evidence, the network proofs attached verbatim such as an AP2 mandate, Verifiable Intent, a Visa TAP signature or an x402 payload. Links: related and labels. The envelope's sig is a detached JWS (EdDSA) over the JCS canonical form of the event."></p>

Canonical URL: `https://schema.halvorai.com/ape/v0.3.json`. Source: [`ape/v0.3.json`](ape/v0.3.json). v0.1 and v0.2 stay published at `https://schema.halvorai.com/ape/v0.1.json` and `/ape/v0.2.json`, and every v0.1 and v0.2 event is still valid under its own version.

**New in v0.3** (two rules and a few optional fields; see [`CHANGELOG.md`](CHANGELOG.md)): an event must declare in `attribution_gaps` the instruction, owner or agent it leaves out, so silence means nothing is missing; and `agent.key_thumbprint` is an RFC 7638 JWK thumbprint. Optional: `payment.join_key` to match the payer's and the payee's record, `payment.settled_at` from the rail, `source.stream_id` / `seq` / `prev_hash` to chain a producer's stream, and `agent.payment_addresses`. [What a record proves](#what-a-record-proves-and-what-it-does-not) says what an APE record can and cannot show.

**New in v0.2** (all optional; see [`CHANGELOG.md`](CHANGELOG.md)):
- **Who saw the payment.** An unknown owner type, `attribution_gaps` and `source.perspective`.
- **What it cost and bought.** `payment.payer_amount` and `payment.fees`, `payment.checkout_digest`, `payment.intermediary`, and `delivery`.
- **Matching runs.** A normalised instruction hash.
- **New evidence kinds.** `tool.response` and `chain.receipt`.
- **A new event.** `agent.reported`, for what the agent told its owner.

## Try it

Validate an example event against the published schema. You need Node.js 18 or later; there is nothing to clone:

```bash
curl -sO https://schema.halvorai.com/ape/v0.3.json
curl -sO https://raw.githubusercontent.com/halvorAI/ape-schema/main/examples/x402-settled.json
npx -y -p ajv-cli@5 -p ajv-formats@3 ajv validate --spec=draft2020 --strict=false -c ajv-formats -s v0.3.json -d x402-settled.json
```

```text
x402-settled.json valid
```

On Windows PowerShell, type `curl.exe` and `npx.cmd` in place of `curl` and `npx`.

Now break it: amounts are strings of minor or atomic units, never JSON numbers. Change `"value": "10000"` to `"value": 10000` in the file and run the last command again with `--errors=text`:

```text
x402-settled.json invalid
data/payment/amount/value must be string
```

To check your own events, clone this repository. The command picks the schema for each event's `ape_version` and also applies the card-number rule in [`docs/FIELDS.md`](docs/FIELDS.md), which JSON Schema cannot express:

```bash
npm ci
npm run validate -- path/to/event.json
```

It prints `valid`, or the rule the event broke (`schema` or `pan`) and why, and exits non-zero.

<details>
<summary><b>The full example event</b> (x402, settled)</summary>

```json
{
  "ape_version": "0.1",
  "id": "evt_01JA8Q4K3T9V2C7M5N6P8R0S1W",
  "type": "payment.settled",
  "occurred_at": "2026-10-17T09:14:03.218Z",
  "environment": "test",
  "source": {
    "id": "src_01JA8P0Z6X1Y2Z3A4B5C6D7E8F",
    "sdk": "@halvorai/ingest@0.1.0",
    "adapter": "x402-client"
  },
  "agent": {
    "id": "agt_research_07",
    "name": "Market research agent",
    "framework": "openai-agents",
    "version": "2026.10.2",
    "key_thumbprint": "NzbLsXh8uDCcd-6MNwXF4W_7noWXFZAfHkxZsRGC9Xs"
  },
  "owner": {
    "id": "own_acme_ltd",
    "type": "business",
    "display_name": "Acme Analytics Ltd",
    "country": "US",
    "kyc_ref": "kyb_88231"
  },
  "instruction": {
    "id": "ins_5521",
    "hash": "sha256:f755e5bdab5721af297a47e30692f0b50c4abd68e52f711e1fe8b970aa4e5890",
    "summary": "Pull the latest EU power prices and summarise.",
    "channel": "chat",
    "issued_at": "2026-10-17T09:13:41.002Z",
    "tool_call_id": "call_x2b9"
  },
  "payment": {
    "payment_id": "x402:eip155:8453:0xf3746613c2d920b5fdabc0856f2aeb2d4f88ee6037b8cc5d04a71a4462f13480",
    "rail": "x402",
    "amount": {
      "value": "10000",
      "unit": "atomic",
      "asset": {
        "network": "eip155:8453",
        "address": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
        "symbol": "USDC",
        "decimals": 6
      }
    },
    "status": "settled",
    "description": "Premium market data, 1 request",
    "rail_ref": {
      "scheme": "exact",
      "network": "eip155:8453",
      "nonce": "0xf3746613c2d920b5fdabc0856f2aeb2d4f88ee6037b8cc5d04a71a4462f13480",
      "tx_hash": "0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef",
      "facilitator": "https://x402.org/facilitator",
      "payment_flow": "authorization"
    }
  },
  "payee": {
    "type": "api_provider",
    "name": "Example Market Data",
    "wallet": {
      "network": "eip155:8453",
      "address": "0x209693Bc6afc0C5328bA36FaF03C514EF312287C"
    },
    "resource_url": "https://api.example.com/premium-data"
  },
  "instrument": {
    "type": "wallet",
    "wallet": {
      "network": "eip155:8453",
      "address": "0x857b06519E91e3A54538791bDbb0E22373e36b66"
    }
  },
  "evidence": [
    {
      "kind": "x402.settlement",
      "format": "json",
      "value": {
        "success": true,
        "transaction": "0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef",
        "network": "eip155:8453",
        "payer": "0x857b06519E91e3A54538791bDbb0E22373e36b66"
      },
      "sha256": "sha256:0000000000000000000000000000000000000000000000000000000000000000"
    }
  ],
  "related": {
    "previous_event_id": "evt_01JA8Q4JZ0B1C2D3E4F5G6H7J8",
    "session_id": "ses_9f2"
  }
}
```

</details>

<details>
<summary><b>Validate in your own code</b> (Ajv)</summary>

```js
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import schema from './ape/v0.3.json' with { type: 'json' };

const ajv = new Ajv2020({ strict: false });
addFormats(ajv);
const validate = ajv.compile(schema);

if (!validate(event)) console.error(validate.errors);
```

</details>

JSON Schema cannot express every rule. Receivers must also reject an event whose free-text fields contain a possible card number (a Luhn-valid run of 13 to 19 digits). [`docs/FIELDS.md`](docs/FIELDS.md#cross-field-rules) lists exactly which fields are free text.

## Run the conformance suite

[`conformance/`](conformance/) holds events every implementation must accept or reject, plus signing and canonical-JSON test vectors. SDKs and receivers should run them in their own tests.

```bash
git clone https://github.com/halvorAI/ape-schema && cd ape-schema
npm ci && npm test
```

```text
All 88 conformance checks passed.
```

## Design goals

1. Rail-neutral: one event shape for card, Stripe, x402, MPP, stablecoin and bank transfer payments.
2. Attributed: every event names the agent, the owner it acts for, and the instruction it acted on.
3. Evidence travels with the payment: network proofs are attached verbatim so any party can verify them later.
4. No spend limits of its own: mandate constraints come from the network credential.
5. Tamper-evident: producers sign each event; receivers chain them.
6. Privacy by default: instructions are a hash plus an optional redacted summary; card numbers never appear.

## What a record proves, and what it does not

These limits were set out in an independent review of v0.2 by SHado ([@dak_shado](https://x.com/dak_shado)).

- **Instruction.** An event carries a hash of the instruction, not its text. It shows the payment was made under a committed instruction. Whether the payment stayed inside what the owner asked for can be checked only when the owner discloses the text, or when the network mandate (AP2, Verifiable Intent) travels as evidence and its limits are checked.
- **Gaps.** Before v0.3, an event could leave out its instruction without saying so. A receiver should report a missing field with no `attribution_gaps` entry as undeclared, never as complete.
- **Mandate.** An event is valid with no mandate and no `mandate` gap, in every version. For a payment under an instruction, a receiver should report that as `undeclared`: the record does not say whether there was a mandate. HalvorAI evidence packs say `mandate: undeclared` for it. The labels are in [`docs/FIELDS.md`](docs/FIELDS.md#v03-rules).
- **Identity.** `agent.id` is the producer's own name for the agent. It is bound to a key only when the event carries `agent.key_thumbprint` and a verifier checks it against the key in a mandate (`cnf.jwk`), or when `agent.kya` names an identity provider whose attestation is checked. The event signature proves which source sent the event, not which agent acted. A payee-side record sees a wallet, not an agent; from v0.3 a producer can list the wallets an agent pays from in `agent.payment_addresses`, which is the producer's claim, not a proof of control. An event with neither `agent.key_thumbprint` nor `agent.kya` is unbound: HalvorAI evidence packs say `identity: unbound` for it rather than leaving it blank.
- **Time.** `occurred_at` is the producer's clock. From v0.3, `payment.settled_at` carries the rail's own time and `settled_at_source` says whether it came from a block, the card network or a processor.
- **Tamper evidence.** Signatures and a receiver's hash chain show that events were not changed after they were received. They cannot show that a producer reported every payment. From v0.3 a producer can chain its own stream with `source.stream_id`, `seq` and `prev_hash`, so a receiver sees an event that never arrived or was changed after the next one was made. Payments the producer never recorded still leave no trace.
- **Joining two sides.** A payer-side and a payee-side record with the same `payment.payment_id` (for x402, network and EIP-3009 nonce) or the same `payment.checkout_digest` are matched on a shared payment id. From v0.3 both sides can carry `payment.join_key`, derived from the rail (`x402:`, `card:`, `bank:` or `checkout:`), so card and bank records can be matched too. The prefix must suit the rail (`x402:` on x402, `card:` on card and Stripe, `bank:` on bank transfers, `checkout:` on any rail and the only one for stablecoin and MPP), and a receiver must recompute the key from the rail ids in the event and not report a key that disagrees as a match. That is a match, not a proof that both describe one transfer, until the rail's own record is checked.
- **Evidence.** Network proofs (AP2, Verifiable Intent, TAP, x402 payment payloads) can be checked by anyone. Stripe objects, MPP receipts, agentic token metadata, x402 settlement responses, on-chain receipts and tool responses are what the producer or facilitator reported, and should be shown as asserted. `payee.receipt_key` is carried, not verified.

## Signing

An envelope is `{ "event": { ... }, "sig": "<detached JWS>" }`. The JWS header is `{"alg":"EdDSA","kid":"<source id>","typ":"ape+jws","ape":"0.3"}` (`ape` is the event's `ape_version`) and the payload is the RFC 8785 (JCS) canonical form of `event`, detached per RFC 7515 Appendix F.

<a name="validate-an-event"></a>

## Versioning

`ape_version` is `MAJOR.MINOR`. Minor versions only add optional fields, and receivers pick the schema by `ape_version`. Within a version, unknown top-level fields and unknown `rail_ref` keys are rejected; keys inside `labels` and `evidence[].value` are open, and receivers ignore the ones they do not use. v0.x may change between minors until v1.0.

The `sha256` values in the examples are placeholders; real events carry the digest of their evidence value.

## Choose your next step

| I want to | Read |
| --- | --- |
| Look up a field and its rules | [`docs/FIELDS.md`](docs/FIELDS.md), generated from the schema |
| Map my rail: AP2, Mastercard Verifiable Intent, Visa TAP, x402 v2, MPP or Stripe | [`docs/MAPPINGS.md`](docs/MAPPINGS.md) |
| Build an SDK that emits APE events (redaction, signing, delivery, spool) | [`docs/SDK.md`](docs/SDK.md) |
| See complete events: x402 settled, MPP settled, Stripe Issuing with AP2 and TAP, Stripe failed, refunded and disputed | [`examples/`](examples/) |
| Emit APE events from Node.js or Python today | [`@halvorai/ingest`](https://github.com/halvorAI/ingest-js), [`halvorai-ingest`](https://github.com/halvorAI/ingest-python) |
| Propose a field or a mapping | [Open an issue](https://github.com/halvorAI/ape-schema/issues) |

Projects that emit or accept APE events can show it with this badge:

```markdown
[![APE v0.3](https://img.shields.io/badge/APE-v0.3-C6F432?style=flat-square&labelColor=1C1C1C)](https://github.com/halvorAI/ape-schema)
```

## Contributing

Rail mappings, examples, conformance cases and doc fixes are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) explains how to run the checks, what is in scope and how quickly we respond. Starter tasks are labeled [`good first issue`](https://github.com/halvorAI/ape-schema/labels/good%20first%20issue).

Questions and open design points go in the [issue tracker](https://github.com/halvorAI/ape-schema/issues). Report vulnerabilities privately; see [SECURITY.md](SECURITY.md).

## License

Apache-2.0. See [`LICENSE`](LICENSE).
