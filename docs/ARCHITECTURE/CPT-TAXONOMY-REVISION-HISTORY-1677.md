# CPT / Taxonomy history — Issue #1677

Status: implementation candidate, pending exact-head evidence. Authority: GOV-OWNER-CONSENT-002; ADR-0218 canonical Definition persistence. Dependency: PR #1676.

Use an additive migration (007a / sequence 75) and one scoped revision table owned by the canonical Definition gateway. Only post_type/Surface 1 and taxonomy/Surface 2 are tracked. No shadow configuration or altered payload checksum. Snapshot contains persisted definition row, dependencies, saved UTC time and trusted ExecutionContext actor; actor is nullable for legacy or context-less writes. Insert and update snapshots share the existing transaction; old row is locked before baseline capture, CAS failure rolls back, permanent delete removes scoped history to avoid resurrecting a reused UUID. Historical values overwritten before tracking cannot be recovered; baseline captured lazily at first tracked mutation. No live schema change or live communication performed.

This tranche stages persistence and MySQL regression assertions. UI list, author projection, preview, compare and revision-safe restore are not yet complete. Do not close #1677 until both surfaces and migration/CAS/rollback/isolation are verified in exact-head CI.
