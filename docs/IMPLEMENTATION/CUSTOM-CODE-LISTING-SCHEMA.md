# Custom Code listing schema

`admin-ui/src/core/custom-code-listing-schema.ts` owns the version-1 JSON-compatible listing identity, item label, page size and column defaults. The existing Custom Code adapter passes these to `enhanceTable`; its drawer derives visibility controls from the same columns. Name is explicitly required. Existing column keys/order/defaults and preference identity remain unchanged.

`listing-schema.ts` supplies the shared TypeScript contract. This bounded first step does not validate database-stored JSON, register components or migrate filters/actions/editors. Do not treat arbitrary imported JSON as a trusted schema. Runtime API loading, permissions and row rendering remain in the existing adapter. No storage migration or new CSS.
