# Shared draft import and preview handling

- Extract the CPT JSON editor and draft dialog into a shared configurable component with trusted request and editor adapters.
- Ignore superseded previews, protect pending input and check the taxonomy source and target before apply or commit. Prevent concurrent taxonomy commits.
- Document the adapter and cover stale responses, formatting and dismissal in the browser suite.
- Separate taxonomy guard initialization from preview creation to satisfy the repository lint rule.
