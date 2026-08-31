# Three-Way Match Engine — PO / GRN / Invoice Reconciliation

Full-stack app that ingests Purchase Order, GRN, and Invoice documents (PDF/image),
extracts structured data via the Gemini API, resolves line items against a SKU
Master catalogue, and computes a live three-way match with item-level reason codes.

```
three-way-match/
  backend/    Node.js + Express + MongoDB + Gemini
  frontend/   Next.js (App Router) + Tailwind + TanStack Query
```

## Setup & Run

### Backend

```bash
cd backend
cp .env.example .env     # fill in MONGO_URI and GEMINI_API_KEY
npm install
npm run dev               # nodemon, http://localhost:4000
```

Requires a running MongoDB instance (local `mongod` or Atlas connection string in
`MONGO_URI`). `AUTH_USERNAME` / `AUTH_PASSWORD` / `AUTH_TOKEN` in `.env` control the
mock login — the token is a static string returned by `POST /auth/login` and must be
sent as `Authorization: Bearer <token>` on every other route.

### Frontend

```bash
cd frontend
cp .env.example .env.local   # NEXT_PUBLIC_API_BASE_URL=http://localhost:4000
npm install
npm run dev                   # http://localhost:3000
```

Login with the credentials from the backend `.env` (defaults: `admin` / `nlawmAZaaZqvRule`).

### Gemini configuration

Set `GEMINI_API_KEY` in `backend/.env`. `GEMINI_MODEL` defaults to
`gemini-1.5-flash`; swap to `gemini-1.5-pro` if you need higher extraction accuracy
on dense multi-page tables (the sample PO has 40 line items across a messy layout).

## Data Model

See `backend/src/models/*.js`. Matches the spec's minimum shape. One deliberate
deviation: **`poNumber`, `grnNumber`, and `invoiceNumber` are NOT unique indexes.**
The spec requires a duplicate upload to be *stored anyway and flagged*
(`duplicate_po` / `duplicate_document`), which a unique index would prevent outright
(insert would throw and the document would never be persisted). Uniqueness is
instead checked in the application layer (`services/duplication.js`) immediately
after a successful insert, and the newly-inserted doc is marked `isDuplicate: true`.

## Parsing Flow

1. `POST /documents/upload` receives `file` + `documentType`.
2. File is saved to `backend/uploads/` (local disk, per assumptions).
3. `services/gemini.js` sends the file + a document-type-specific prompt to Gemini,
   asking for strict JSON matching the minimum required shape.
4. The raw response is checked for valid JSON and required fields; on failure it
   retries **once** with the same prompt, then throws a clear `422` error rather
   than persisting anything.
5. `utils/validation.js` coerces types (Gemini sometimes returns numbers as strings)
   and re-validates that the coerced payload actually has the values it needs.
6. `services/masterResolution.js` resolves every line item against `SkuMaster`
   (see below) — this never blocks step 7.
7. The document is persisted **independently of whether a PO already exists** for
   that `poNumber` (Mongoose queries by string, no foreign key / ref requirement).
8. `services/duplication.js` runs and flags the document if its natural key
   already existed before this insert.
9. Every step above appends an entry to `MatchAudit` for that `poNumber`.

`rawParsed` (the untouched Gemini output) is stored on every document for debugging
without needing to re-upload the source file.

## Master Resolution & Matching Key

- Lookup order: `SkuMaster.skuErpCode == itemCode`, then `SkuMaster.eanCode ==
  itemCode`, both case-insensitive and whitespace-trimmed.
- If neither matches, the item keeps `skuMaster: null` and is flagged
  `unmapped_master_sku` — it is never dropped from the document or from the match
  view; it just can't be reconciled against other documents by anything more
  specific than its own raw code.
- **Matching key** used to group PO/GRN/Invoice lines together for comparison:
  `SkuMaster._id` when resolved, else the normalised raw `itemCode`. This means an
  unresolved item on a GRN and an unresolved item on an Invoice with the *same* raw
  code will still be compared against each other (and against the PO if it also
  used that code) — resolution failure only removes the "same product, different
  spelling" superpower, not comparability altogether.
- Because resolution is looked up fresh on every parse (not cached), uploading the
  missing `SkuMaster` record later and re-fetching `/match/:poNumber` will pick up
  the resolution on the *next* upload of that item — existing stored documents keep
  whatever `skuMaster` reference they were resolved to at parse time. (A "reconcile
  now" re-resolution endpoint would be a natural next step — see Known Limitations.)

## Matching Logic

`services/matchEngine.js` — `computeMatch(poNumber)` is called fresh on every
`GET /match/:poNumber` (and by the summary endpoint), never cached.

1. Fetch all PO / GRN / Invoice documents for `poNumber`.
2. If any of the three types has zero documents → `insufficient_documents`.
3. Pick a **primary PO** = the first non-duplicate PO uploaded (falls back to the
   first PO uploaded if all are somehow flagged). Only the primary PO's item
   quantities count toward `poQty` — a duplicate PO upload does not double the
   ordered quantity.
4. Aggregate quantities per matching key across all **non-duplicate** GRNs and
   Invoices (a duplicate GRN/Invoice is surfaced as a conflict but excluded from
   quantity totals, to avoid silently double-counting a re-upload).
5. Compute item-level reason codes (qty comparisons, price/MRP tolerance checks
   with divide-by-zero guards, `item_missing_in_po`, `unmapped_master_sku`).
6. Compute document-level reason codes (`duplicate_po`, `duplicate_document`,
   `invoice_date_after_po_date`).
7. Roll up to overall status:
   - `mismatch` if any hard-violation code (qty exceeds, date, duplicate,
     item_missing_in_po) exists anywhere, item- or document-level.
   - else `partially_matched` if quantities aren't fully reconciled item-by-item
     or any soft warning exists (`price_mismatch`, `mrp_mismatch`,
     `unmapped_master_sku`).
   - else `matched`.

## Out-of-Order Upload Handling

Every document is linked to its PO purely by the `poNumber` string field — there is
no foreign key / ref to an existing `PurchaseOrder._id`. An Invoice or GRN can be
uploaded and persisted before any PO exists for that number; it will just sit there
until `computeMatch` is asked for that `poNumber`, at which point it reports
`insufficient_documents` (missing types are never treated as zero quantity — the
status only becomes `mismatch`/`partially_matched`/`matched` once all three types
are present).

## Duplicate Handling

See "Data Model" above for why uniqueness isn't a DB constraint. Practically:
- 2nd PO for a `poNumber` that already has one → stored, `isDuplicate: true`,
  surfaced as `duplicate_po`, excluded from the primary PO's quantity totals.
- 2nd GRN/Invoice reusing a `grnNumber`/`invoiceNumber` under the same `poNumber` →
  stored, `isDuplicate: true`, surfaced as `duplicate_document`, excluded from
  quantity totals but still visible/selectable as its own sub-tab in the UI so the
  conflict can be inspected.

## Frontend Architecture & State Management

**TanStack Query** was chosen over Redux Toolkit because almost all frontend state
here is server state (documents, match results, SKU masters) rather than complex
client-only state — `/match/:poNumber` is explicitly meant to be re-fetched live
rather than cached client-side across writes, which is exactly the
invalidate-on-mutation model TanStack Query is built for (`onSuccess:
queryClient.invalidateQueries()` after every upload/create/update/delete). The only
genuinely local UI state — which top tab, which sub-tab, upload modal open/closed —
lives in plain `useState` in `app/dashboard/page.tsx`, which is enough given how
little of it there is; a global store would add indirection without buying
anything here.

Auth token is stored in `localStorage` and attached via a small `fetch` wrapper
(`lib/api.ts`) rather than a full interceptor library, since there's only one
static token and one failure mode (401 → the `AuthGuard` component would need to
redirect on read — currently it only gates on mount; see Known Limitations).

## Assumptions

- Local disk storage for uploaded files (`backend/uploads/`) — no cloud blob store.
- Mock auth: one static username/password/token trio configured via `.env`.
- UOM conversion across documents is out of scope, per spec — quantities are
  compared as-is.
- `SkuMaster.priceTolerance` defaults to `0.05` (5%) when not set on a record.
- MRP tolerance is fixed at ~1% per the spec table (not configurable per-SKU).
- `invoice_date_after_po_date` is implemented literally as written in the rules
  table ("No Invoice date may be after the PO date"). Worth flagging: in the
  sample documents (and in most real procurement flows) the invoice is dated
  *after* the PO by design, so this rule fires on essentially every real-world
  upload — see `sample-outputs/sample-match-result.json`, which triggers it. I
  implemented the rule as specified rather than guessing the intended direction
  was reversed, but this is the first thing I'd confirm with the reviewer.
- PO Amount on the Summary tab is derived (`poQty × best-known unit rate`) since the
  minimum required PO fields don't include a unit price — the PO document itself
  only carries `itemCode`/`description`/`quantity` per spec.

## Known Limitations / What I'd Improve With More Time

- No re-resolution job: if a `SkuMaster` is created *after* a document was parsed,
  that document's already-stored items keep `skuMaster: null` until it's
  re-uploaded. A cheap fix is a `POST /documents/:id/reresolve` endpoint that reruns
  `resolveItems` and saves.
- `AuthGuard` only checks token presence on mount, not on every 401 response — a
  401 mid-session (e.g. token rotated) surfaces as a failed query rather than a
  redirect to `/login`.
- No pagination on `/documents` or `/masters/sku` — fine for an assignment-scale
  dataset, not for production volume.
- The Summary tab's "PO Amount" falls back to averaging invoice rates when no
  `SkuMaster.agreedRate` is on file, which is a reasonable but arguable choice
  worth flagging in review.
- No automated tests included given the timeline — I'd add Jest/Supertest coverage
  for `matchEngine.js` first, since it's the highest-value/highest-risk logic.

## AI Tools Used

Built with the help of Claude (Anthropic) for scaffolding the Express/Mongoose
backend, the matching engine logic, and the Next.js/Tailwind frontend components,
based on the assignment's PDF spec and the three sample documents (PO, GRN,
Invoice) provided.
