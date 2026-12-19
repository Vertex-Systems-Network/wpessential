# Custom Code listing schema

`admin-ui/src/core/custom-code-listing-schema.ts` owns the version-1 JSON-compatible listing identity, item label, page size and column defaults. The existing Custom Code adapter passes these to `enhanceTable`; its drawer derives visibility controls from the same columns. Name is explicitly required. Existing column keys/order/defaults and preference identity remain unchanged.

`listing-schema.ts` supplies the shared TypeScript contract. Both filters and sorting use listingOptions. Language and Hook Location resolve by stable key with fallback to legacy positional settings in the shared table. Priority uses a numberRange filter from 0 to 1000. Date and Date range both refer to the date column. The adapter maps date sorting to activated_at and retains the existing request contract.

Date and Created At use the shared datetime-minute renderer. Status views and labels share one list. Loading, permissions, lifecycle and execution remain outside the presentation schema. No database migration is required.
