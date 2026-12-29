# Custom Code integrated listing configuration

The existing shared table remains the rendering/state/settings owner. `custom-code-listing-schema.ts` now owns columns, dictionaries, status labels, select options, numeric range, date controls and sortable field mappings. The adapter iterates columns for cell order and resolves control column keys to indexes. This removes numeric language/hook/sort offsets and duplicate cell order.

Presentation transformations (author label, targeting counts, existing date output) remain module adapters. Current source-owned control configuration is JSON-compatible but not yet part of the runtime-validated ListingSchema contract; do not load it from arbitrary stored JSON. API authorization, query allowlists and pagination remain server-owned. No lifecycle actions or backend write behavior are introduced by this batch.

Default labels, order, filter visibility, table identity and saved preference keys are preserved. Validate typecheck/build plus existing Custom Code and shared-toolkit browser/WordPress E2E. Before/after visual acceptance, control-schema runtime validation and common Create/Edit remain pending.
