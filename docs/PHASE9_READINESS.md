# Phase 9 application readiness and controlled operations

This document covers local application verification only. The owner confirmed Vercel, Railway, MongoDB Atlas and Cloudinary are connected and operational; provider inspection, configuration, deployment and live integration checks were excluded from Phase 9.

## Staff reconciliation procedure

1. Restrict the operation to authorized staff. Make a verified database backup and record the application revision, time, collection counts and current index list before any production change. Keep checkout closed to real shoppers until discrepancies and historical commitments are resolved.
2. Open `/admin/reconciliation`. Record every count and investigate the first 100 rows in each section. If a count exceeds 100, continue from inventory, reservation and order records using authorized database access; the page is a bounded sample, not an export.
3. For each unverified opening balance, physically count that SKU and compare purchase, adjustment and outstanding order records. Enter a verified opening count only through the audited inventory control with a reason and operation ID. Never infer a count from legacy `quantity`.
4. For each invalid balance (negative, fractional, unsafe or reserved greater than physical), preserve the raw record and movement history for investigation. Do not attempt routine adjustments while the balance is invalid. Establish the correct physical count and active commitment from source evidence, then obtain a case-specific authorized repair plan and rehearse it in isolation.
5. For a reserved difference, sum **active** allocations by product and compare to `inventory.reservedStock`. Released and consumed rows contribute zero. Trace order and movement IDs. Check orphaned allocations and duplicate `(orderId, productId)` groups. Do not reset the balance or create/delete allocations automatically; obtain a case-specific authorized repair plan and verify transaction rollback and audit entries before any live correction.
6. For each open legacy order, inspect the original customer commitment and staff processing records. Record whether physical stock was already consumed or promised. Do not create inferred reservations, shipments, cancellations or delivery events. Escalate uncertain cases to the owner.
7. Repeat the read-only view after each approved correction, compare counts and movement history, and retain a signed investigation record. A zero exception count alone does not prove a correct physical count.

## Product text-index migration rehearsal and release procedure

Run `npm run test:index-readiness` with `SEVENCO_MONGOD` pointing to a local MongoDB executable. The script creates a temporary replica set and 250 synthetic products, recreates the Phase 7 `{name:"text",description:"text"}` index, replaces it with the Phase 8 key, verifies specification text search and exact SKU equality, examines query plans, restores the old index, and deletes its temporary database. It does not connect to a production URI.

Before any later authorized production migration, obtain a verified backup and restore test, a maintenance window, and a rollback decision point. Inspect `db.products.getIndexes()` and record the **actual** existing text-index name and options; do not assume the rehearsal name. Confirm unique SKU, slug, order reference/idempotency, reservation pair/mutation, movement mutation, shipment order, return operation and admin session indexes. Check index storage and representative `explain("executionStats")` plans with production-like data. A MongoDB collection permits one text index, so plan a controlled drop of the recorded old text index followed by creation of the exact Product schema key and weights:

```javascript
db.products.createIndex(
  { name: "text", sku: "text", shortDescription: "text", description: "text", "specifications.value": "text" },
  { weights: { sku: 10, name: 8, "specifications.value": 2, shortDescription: 1, description: 1 } }
)
```

Verify exact SKU, name, specification, brand/category, filters and stable pagination before opening traffic. Text search tokenizes hyphenated SKUs broadly; exact SKU discovery relies on the unique SKU equality index. To roll back, stop incompatible application traffic, drop only the newly recorded text-index name, recreate the original key/options from the saved index definition, restore the prior application revision, and verify queries. If a migration fails mid-step, keep traffic closed and restore from the verified backup or complete the rehearsed rollback. Never run `syncIndexes()` against production automatically.

## Interrupted requests and rollback

- Checkout: keep the original idempotency key, payload and acknowledged quote when retrying an uncertain response. Look up the accepted order before creating another attempt. Never infer failure from a lost HTTP response.
- Inventory, delivery and shipment mutations: retry an uncertain request with the original mutation ID and same body. A different body for the same ID must conflict. Inspect the authoritative record and movement history before manual action.
- Failed delivery: do not restock. Inspect received units and record only verified sellable returns through the guarded return workflow.
- Application rollback: preserve database backups, index definitions and the previous app revision. Revert app code only after checking compatibility of new documents and indexes. Do not downgrade or rewrite order pricing snapshots, allocations or movement history.
- Restore drill: use an isolated database and synthetic records, verify collection counts, unique indexes, transactions and a full checkout/cancel/dispatch cycle. A production backup restore was outside this phase and must be separately authorized and recorded.

## Remaining gates

Application engineering: local suites, isolated transaction tests and browser checks passed, subject to the limits in PROGRESS. Data and operations: actual stock counts, reserved differences, orphan/duplicate checks on real records, legacy commitments and a verified production backup/restore remain owner and staff work. Provider connectivity is owner-confirmed and was not independently inspected in this phase. Tax compliance and whether the current tax-inclusive configuration is legally sufficient require owner advice; the application does not infer legal rules. Phase 10 may change presentation but must preserve these contracts and guarded mutations.
