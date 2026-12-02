# Custom Code module — AI-Native plan V1

Status: active migration; feature expansion planned. Owner direction: 2026-12-02.

Custom Code is an independent Free module and admin screen. Site Tools Kit owns global design settings only. Existing `wpessential_site_kit_snippets` data stays in place so the move does not discard saved code. The first migration retains the existing CSS, SCSS-lite, HTML and JavaScript editor, locations, conditions, priority, safe mode, capability checks and non-executable PHP boundary.

This new module sits outside the historical 56-surface option-contract registry. Its own schema/AI ability contract is a future milestone; no placeholder registry surface is added.

## Product direction

The target combines the header/footer placement of Insert Headers and Footers, the snippet library and management workflow of Code Snippets, and the scoped code projects of WP Coder. These are product references, not imported code or a claim of current feature parity.

| Stage | Free scope |
|---|---|
| Migrated baseline | Independent toggle and screen; existing snippets and storage; CSS, SCSS-lite, HTML and guarded JavaScript; site location, device/page conditions, priority, enable/disable and safe mode |
| Next editor | Dedicated snippet list/search, status and safe edit screen; syntax highlighting, validation, preview, version history, import/export, reusable libraries, environment promotion, advanced rule groups, scheduled activation and team review |
| AI-Native | Read/list/schema abilities; draft and bulk proposals; static validation and advanced impact analysis; preview of affected pages; explicit user approval before applying; policy gates, audit trail and rollback |

Server-side PHP execution is excluded until a dedicated security ADR and recovery design resolve ADR-0004/ADR-0193. Stored unknown/PHP rows remain preserved but inert. All approved Custom Code product features belong to Free; no Pro edition or entitlement split is planned.

## Migration and acceptance

1. Move the existing management UI and runtime toggle out of Site Tools Kit without changing the stored option or executing a saved snippet twice.
2. Confirm old code still renders at each supported location when Custom Code is enabled, and stops when the module is disabled. Site Tools Kit toggle must not control it.
3. Confirm old Site Tools Kit `group=snippets` links redirect to Custom Code, saved rows remain editable, and no snippet tab remains in Layout/Kit.
4. Build the new editor, import/export, history, preview and AI proposal flow as separate reviewed milestones. Test permissions, output escaping, rollback and safe mode before release claims.

References: https://wordpress.org/plugins/insert-headers-and-footers/ ; https://wordpress.org/plugins/code-snippets/ ; https://wordpress.org/plugins/wp-coder/
