# Changelog

All notable changes to the Agent Payment Event (APE) schema. Versions follow `MAJOR.MINOR`; minor versions only add optional fields. Until v1.0, a minor version may still make breaking changes, and the changelog will say so.

## Unreleased

- **Tools:** `npm run validate -- event.json` checks any event file against its schema version and the card-number rule. No schema change.
- **Examples:** MPP settled, Stripe refunded and Stripe disputed.
- **Docs:** how a receiver should report the mandate of a payment under an instruction (`evidence`, `declared:<reason>` or `undeclared`). The v0.3 rule that silence means "nothing is missing" covers the instruction, owner and agent, not the mandate. No schema change.

## 0.3.0

Adds two rules and a few optional fields, after an external review found that the record could claim more than it proves. **Breaking for producers that move to `0.3`:** an event that leaves out its instruction, owner or agent must now say so. `0.1` and `0.2` events are unchanged and stay valid under their own version; receivers accept all three.

Reviewed by SHado ([@dak_shado](https://x.com/dak_shado)), whose review of the v0.2 documentation led to the two v0.3 rules, the optional fields below and "What a record proves, and what it does not" in the README.

- **Declared gaps:** a payment event with no `instruction`, any event whose `owner.type` is `unknown`, and any event whose `agent.id` is `unattributed` must list that field in `attribution_gaps`. Silence, or an empty list, now means "nothing is missing", and the schema refuses an event that contradicts it.
- **Agent key thumbprint:** `agent.key_thumbprint` is an RFC 7638 JWK thumbprint (base64url SHA-256, no padding, 43 characters), so receivers can compare it with the `cnf.jwk` of an AP2 or Verifiable Intent mandate.
- **Optional fields** (only in an event that says `0.3`):
  - `payment.join_key`: one value on the payer's and the payee's record of a payment, derived from the rail (`x402:<chain>:<nonce>`, `card:<network transaction id>`, `bank:<end-to-end id or trace number>`, `checkout:<checkout_digest>`). The prefix must suit `payment.rail`: `x402:` or `checkout:` on `x402`; `card:` or `checkout:` on `card` and `stripe`; `bank:` or `checkout:` on `bank_transfer`; only `checkout:` on `stablecoin` and `mpp`. Receivers must recompute the key from the rail ids where the event carries them and must not report a key that disagrees as a match. Two records with the same key are matched, not proven to be one transfer.
  - `payment.settled_at` with `settled_at_source` (`block`, `network`, `processor`): when the rail says the money moved, by the rail's own clock.
  - `source.stream_id`, `source.seq` and `source.prev_hash`: a producer's own stream becomes a chain, so a missing event leaves a hole in `seq` and an edited one breaks the next `prev_hash`.
  - `agent.payment_addresses`: the wallets the agent pays from, so a payee-side record of a payment from one of them can name the agent.
- **Docs:** the README says what a record proves and what it does not (instructions are committed, not disclosed; the hash chain covers what was received; identity holds when a key is checked; a buyer and seller record are matched, not proven, on a shared payment id; which evidence is verifiable and which is asserted).
- **Examples:** the three v0.2 examples, as v0.3, using the optional fields.

## 0.2.0

Adds optional fields and one event type. A `0.1` event is unchanged and stays valid; an event says `"ape_version": "0.2"` to use anything below. The JWS header `ape` matches the event's `ape_version`.

- **Unknown owner:** `owner.type` may be `unknown`, with an optional `owner.unknown_reason` (`not_visible_to_observer`, `not_provided`).
- **Attribution gaps:** `attribution_gaps` says which of owner, agent, instruction and mandate are missing, and why.
- **Observer:** `source.perspective` is `payer`, `payee`, `facilitator` or `network`, so payer-side and payee-side records of one payment can be joined.
- **Delivery:** `delivery` carries request and response hashes, response size, HTTP status and a short summary of what the payment bought.
- **Payment:**
  - `payment.payer_amount` and `payment.fees` say what the payer was debited when it differs from what the payee received.
  - `payment.checkout_digest` names the checkout the payment is for.
  - `payment.intermediary` names a marketplace or referrer and its reconciliation tag.
  - `rail_ref.submitter` (x402, stablecoin) is the address that submitted the transaction.
- **Instruction:** `instruction.normalised_hash` with `instruction.normalisation` (`ws-lower-v1`), so two runs of one task can be matched. `hash` is unchanged.
- **Payee:** `payee.receipt_key` is the key the payee signs receipts with (carried, not verified).
- **Evidence kinds:** `chain.receipt` (the on-chain receipt) and `tool.response` (what a tool showed the agent).
- **New event type** `agent.reported`: what the agent told its owner about an instruction. It has no payment; it has `instruction` and a `report` with the claimed payment count and amount, and a hash of the message.
- **Examples:** a payee-observed x402 payment with attribution gaps, a payer-side payment with fees and a tool response, and an agent report.

## Unreleased (v0.1 clarifications, included in 0.2.0)

Clarifications to v0.1, plus one tightening. The JSON Schema is unchanged.

- **Tightening:** the free-text fields checked for card numbers are now listed exactly in `docs/FIELDS.md`, and include `payee.website`, `payee.resource_url` and `labels` keys. Receivers adopting this reject events with a card number in those fields (`pan_detected`). Identifiers and `evidence[].value` are never checked.
- `rail_ref` keys are closed per rail, as the schema already says. The README and `docs/FIELDS.md` no longer say receivers ignore unknown `rail_ref` keys. `labels` and `evidence[].value` stay open.
- x402 mapping: `payment_id` is `x402:<network>:<nonce>` on every stage after the challenge, never the transaction hash. `payment.requested` uses `x402:<network>:requested:<event id>`, and the answering `payment.authorized` links back with `related.previous_event_id`.
- New `conformance/` folder: events with their expected verdicts, a signing vector and canonical-JSON vectors, checked in CI by `npm test`.

## 0.1.0

First public draft.

- Event envelope: `event` plus a detached EdDSA JWS (`sig`) over the RFC 8785 canonical form of the event.
- Event types: `payment.requested`, `payment.authorized`, `payment.settled`, `payment.failed`, `payment.refunded`, `payment.disputed`.
- Rails: `card`, `stripe`, `x402`, `mpp`, `stablecoin`, `bank_transfer`, each with its own allowed `rail_ref` keys.
- Attribution blocks for agent, owner and instruction (hash plus optional redacted summary).
- Amounts as decimal integer strings in minor units (with ISO 4217 currency) or atomic units (with a CAIP-2 asset).
- Evidence array carrying network proofs verbatim: AP2 mandates, Verifiable Intent chains, Visa TAP signatures, x402 payloads and settlements, MPP receipts, Stripe objects, agentic token metadata and KYA attestations.
- Mapping tables for x402 v2, Stripe, MPP, AP2, Mastercard Verifiable Intent, Visa TAP and Mastercard Agentic Tokens.
