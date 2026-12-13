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

## Reference research and gap map (2026-12-03)

The current WordPress.org plugin descriptions were reviewed for WPCode 2.4.2, Code Snippets 4.1.1 and WP Coder 5.0.2. Their editions differ; this map is a product inventory, not a claim that their source code is reused. Every approved WPEssential implementation below is Free.

| User workflow | Reference capabilities | WPEssential status / next implementation |
|---|---|---|
| Find and organize | Search, status/type filters, tags, pins, notes, counts, card/table views | Live search, status, type and location filters with counts are the first workspace increments; tags, pins, notes and bulk actions follow. |
| Write and validate | Syntax-aware editor, linting, code checking, keyboard save, unsaved warning | Existing plain textarea and SCSS-lite validator; dedicated editor and per-language validation follow. |
| Place code | Header/footer/body/content hooks, conditional rules, shortcode and block placement, typed attributes | Existing hooks and basic page/device rules; shortcode/block, attributes and advanced rule groups follow. |
| Reuse and move | Snippet templates, import/export, library, history and restore | Planned with dry-run conflict review, bounded files and rollback. |
| Preview and operate | Test mode, live preview, scheduling, role controls, diagnostics, active-on-page insights | Planned with scoped preview and explicit activation; no visitor-visible preview until approved. |
| AI-Native | Draft proposals, validation, impact preview, approval, audit and rollback | Planned as typed, permissioned abilities; generated code never executes directly. |

Safety boundary: PHP execution remains excluded pending a separate security ADR for fatal recovery, compatibility and rollback. Saved PHP/unknown rows remain inert and preserved. Import and AI proposals must go through the same sanitizer, capability checks and review gates as the UI.


## Workspace increment — focused editing (T05, 2026-12-03)

T05 working scope: Issue #1659, bounded focused editor increment. Reuses the existing snippet form, row IDs, capability and nonce checks, and canonical storage; single-row focus mode, return to list, dirty state/leave-page protection, Ctrl/Command+S, duplicate-submit guard and paired browser persistence assertions. No server execution, storage migration, new dependency, or PHP/AI executor; dedicated syntax-aware editing and validation remain open.

Change impact: shared Site Kit admin form enhancement only; unchanged snippet rendering, option shape, authorization and sanitization. Rollback is a source revert. Runner RB-0144 is IMMEDIATE_REQUIRED: exact-head CI including existing Custom Code lifecycle and new focused edit/keyboard save/preservation checks. No parity or release claim before CI and merge.


## Workspace increment — native editor and preflight

PR #1670 exact head 05384da87835b892d061b06858a824d3057d1506 passed 9/9 workflows; WordPress E2E 47131370104 passed 57/57; merged 4fa1be61f2bba80526c8854bbfbb6996cb3c00fe. Issue #1659 remains open.

Second workspace increment: optional native WordPress CodeMirror in focused mode, language settings limited to permitted Free types, plain-text fallback, text synchronization, keyboard save, and server-side preflight rejecting invalid editable rows before option writes. Existing protected rows, IDs, nonce/capability checks and frontend execution semantics remain unchanged. No PHP executor, full JS parser, or new dependency.

Reference: https://developer.wordpress.org/reference/functions/wp_enqueue_code_editor/ (native settings and user preference). RB-0145 immediate merge gate; PHP unit and paired browser regression cover protected/blank rows, invalid SCSS no-write, syntax editor round trip, and prior lifecycle. Runtime verification pending.


## Workspace increment — filter counters

PR #1671 corrected exact head f29c688c552a1ab522272fb7f346e1a602d5bbce passed 9/9 required workflows: PHP Quality 47142209897, Platform Compatibility 47142209885, Governance 47142209847, Changelog 47142209899, Architecture 47142209886, Package 47142209889, WordPress E2E 47142210004 (57/57), Browser Accessibility 47142209890, CI Complete 47142209998; merged 8b013c4f289a7843d1811ea38ef6f8174acdf541. Native editor and invalid-save preservation accepted.

Workspace counters increment: status, language and location option labels count the editable saved rows (including pending metadata edits, excluding new unsaved placeholders and protected rows); counts remain independent of current filters. Clear filters resets search and all three selectors, restores list and focus. No storage or execution change. Full JavaScript syntax rejection is not claimed.

RB-0146 immediate merge gate: existing WordPress lifecycle test extended for per-filter counts, reset, live status and persistence. No migration, dependency, or production release. The broader #1659 roadmap remains open.

---

## Owner scope addendum — managed table, shared CPT UI and language-aware snippets (2026-12-14)

**Status: planning/contract work only.** This addendum records the owner-provided product direction and converts it into bounded AI-Native milestones. It does not claim the storage, editor, language runtimes or library are implemented.

### Product boundary and storage ownership

- Custom Code remains a **Free** module.
- Persist snippet records through WPEssential's canonical **Custom Tables** system. Custom Code must declare/consume a managed table definition through that owner module; it must not create a parallel ad-hoc table, raw SQL store, or second source of truth.
- The Custom Tables implementation contract currently marks managed physical-table implementation as planning/not authorized. Therefore the storage and data-migration milestone is **dependency-gated** until that owner contract permits the specific managed-table lifecycle. Do not bypass it with a Custom Code migration.
- Preserve existing snippet records and stable identifiers from `wpessential_site_kit_snippets`. Define a deterministic, recoverable import/cutover, no duplicate frontend output, and a rollback route before changing the canonical read/write path. Legacy PHP/unknown rows stay preserved and inert.

### Free/Pro storage boundary — hard architecture gate

The repository split creates a product boundary conflict that must be resolved before CC-B:

- The Free Custom Code module is owned by `wpessential`, while the current Custom Tables module/builder is listed under Pro's `frameworks/Modules/` and Pro admin entries. Free Custom Code **must not require or call a Pro-only module**.
- Verified current source split: the Pro README places every `frameworks/Modules/` implementation, including Custom Tables, in `wpessential-pro`; Free Custom Code is explicitly Free-owned. Free has a `MigrationRegistry`/`MigrationRunner` for fixed plugin migrations, but that alone is not the Pro Custom Tables definition/builder contract and does not satisfy this requirement by implication.
- Preferred architecture to evaluate: define a minimal, internal, Free-owned managed-storage contract/provisioner in the shared Platform/Kernel. Custom Code declares its internal table through that contract; Pro's user-facing Custom Tables module composes the same contract. Keep the Pro Table Builder and premium module screens in Pro. Do not copy the Pro module wholesale into Free or create a second competing schema/migration engine.
- Recommended decision: evaluate a Free-owned internal managed-storage descriptor/provisioner that uses the existing Free migration lifecycle for this fixed, plugin-owned table, then make the Pro Custom Tables builder compose the same storage contract where applicable. The contract must not expose arbitrary table DDL or migration execution to Free users. This is a proposal for CC-A review, not an assertion that the existing Custom Tables runtime already supports it.
- This extraction is a separate shared-platform/cross-repository milestone. It requires ownership review, Free-only package boundary checks, compatible Free+Pro pair checks, upgrade/recovery evidence, and an explicit decision that the Free provisioner may create this internal Custom Code store without exposing arbitrary managed DDL to Free users.
- Until that boundary is accepted, **CC-B is BLOCKED**. Keep Custom Code 100% Free in the plan, but do not create its physical table, call Pro code, or silently switch to an unrelated option-table/ad-hoc implementation. If the shared contract cannot safely support the requirement, stop at the contract gate and record the packaging decision for the owner.

### List screen — reuse the shared CPT list-table system

Use the current shared CPT/Taxonomy list-table primitives and configuration APIs. Do not fork a Custom-Code-only table implementation unless the shared component is extended through its existing public contract.

| Column | Default |
|---|---|
| Name | Visible |
| Description | Visible |
| Language | Visible |
| Priority | Visible |
| Devices | Hidden |
| Hook Location | Visible |
| Display On | Hidden |
| Shortcode | Visible |
| Tags | Hidden |
| By | Visible |
| Revisions | Hidden |
| Status | Hidden |
| Date | Visible |
| Created at | Hidden |

The list must support saved column preferences while applying the defaults above for a fresh install. Shortcodes use a stable, non-reusable snippet key and are displayed as copyable text; changing a title must not silently change an already-used shortcode.

Provide counted views for **All, Active/Published, Draft, Locked, Inactive/Deactivated, and Trash**. Lock is an edit-protection flag, not a publishing status; define its interaction with activation and permissions explicitly. Row and bulk operations: **Publish/Activate, Draft, Lock, Move to Trash, Deactivate, Duplicate**. Duplicate creates a collision-safe new draft, preserves allowed configuration, and does not copy revision identity or execute output.

### Filters and initial defaults

Available filters: date, date range, priority, device breakpoint, Display On target, Hook Location and Language. Default-visible filters: **Date, Hook Location and Language**. Filters share the CPT list filter/count/date-range behavior where compatible; counts must have documented semantics and must not change the result set unexpectedly.

### New/Edit screen and shared CPT editor

Use the same configuration-driven CPT New/Edit editor renderer, sidebar cards, save lifecycle and shared controls. Supply a Custom Code screen configuration so only relevant options appear; do not fork the CPT editor or show inert controls.

The screen is organized around: Name/Description; Language and code editor; Hook Location; Display On rules; responsive breakpoints; Priority; Tags; Status/Publishing; author/date; revision/history; and contextual help-library import. Conditional sections must reflect the selected language and placement. A stored shortcode is read-only identity metadata, not a free-form executable field.

### Language support is split into authoring and execution

The requested language choices are: **PHP, CSS, JavaScript, LESS, Sass/SCSS, XML, HTML, Python, C#, C++, .NET and Go**. The implementation contract must expose separate capability states for editor support (highlighting, validation/formatting), compilation/translation, preview, and site execution. Selecting a language must never imply that WordPress can safely execute it.

- WordPress/browser-native output languages require explicit location, capability, escaping/sanitization, safe-mode and compatibility rules.
- LESS/Sass require a reviewed, deterministic compiler/asset strategy before claiming generated CSS output.
- XML requires an explicit output/use case and safe serialization contract.
- PHP remains **inert by default**; enabling server-side execution requires a separate accepted security ADR and recovery design under ADR-0004/ADR-0193. Administrator-only access is not a sufficient mitigation.
- Python, C#, C++, .NET and Go cannot execute inside a normal WordPress request without an external runtime. Treat these as authoring/library formats until a separately reviewed, explicitly authorized isolated execution adapter exists. No remote runner, network call, credential handling or code execution is implied by this plan.
- The editor must show the exact supported capability for each language. Syntax highlighting alone is not validation or runtime support.

### Hook locations

Expose eight logical placements: **Header Before/After, Body Before/After, Content Before/After, Footer Before/After**. Freeze the exact WordPress hook/filter mapping for each placement, output ordering, theme/plugin compatibility behavior, duplicate prevention and fallback behavior in the technical contract. Missing theme hooks must produce a visible diagnostic rather than silently placing code elsewhere.

### Display On and admin targeting

Support typed, composable conditions for:

- selected Post/Page and registered post-type objects;
- selected Taxonomy terms;
- all posts, all pages, all taxonomies;
- all admin areas or selected allowlisted admin screens;
- entire site, front page, blog index, author, archive, search and supported singular contexts;
- WooCommerce Shop, Cart, Checkout, My Account and Order Received/Thank You contexts only when WooCommerce is active and the target exists.

Post/Page and term selectors show at most three initial suggestions, then use debounced, permission-checked AJAX search with pagination and stable IDs. Search results must be escaped, capability-scoped and revalidated server-side on save and render. Conditions use a typed rule model with explicit AND/OR semantics, deterministic priority/order, duplicate-match-once behavior and a safe no-match default. Admin screen targeting accepts registered screen identifiers only; it never accepts arbitrary route, callback or script input. Unsupported/inactive integrations show a clear unavailable state and emit no output.

### Responsive breakpoint targeting

Populate Devices from the **currently active Layout breakpoint registry**, not a hard-coded list. Allow multiple breakpoints and preserve stored IDs when a breakpoint is later removed, while marking it unavailable. Define per-language behavior: CSS media scoping and JavaScript matchMedia/load behavior may be supported after review; markup/server-only formats must not be presented as responsive runtime filters unless a tested mechanism exists. No duplicate Layout breakpoint registry.

### Code editor

Prefer the existing WordPress-native CodeMirror integration and plain-text fallback where available. Provide language-aware syntax modes, editor suggestions only from a vetted language/provider, formatting only where a safe formatter is available, find/replace, standard keyboard shortcuts, unsaved-change protection and visible validation results. Any formatter or validator must preserve source unless the user explicitly applies a previewed transformation. The editor must never execute code to produce suggestions or preview.

### Tags, revisions and curated help library

- Tags are reusable, searchable and multi-select. Define a canonical tag owner/schema, uniqueness/case rules, deletion behavior and safe import/export. Do not encode tags as arbitrary executable metadata.
- Revisions retain author, timestamp, diff and restore semantics; restoring creates a new current revision and is permission/audit checked. Revision data must use an accepted WPEssential history/storage owner rather than an untracked second history table.
- Replace “every code snippet on the internet” with a **curated, maintainable library**. Only include code with a verifiable source and reuse license/permission, attribution, WordPress/PHP compatibility metadata, security review, version/update owner and removal process. Do not scrape or redistribute arbitrary internet code, proprietary examples or unlicensed snippets.
- Library entries are inert templates until explicitly imported. Import uses dry-run, field/condition review, conflict report and explicit confirmation; importing never activates or executes a snippet. WordPress help examples should be sourced from official WordPress developer documentation or other explicitly compatible licensed sources.

### AI-Native development and product abilities

Build each milestone using the repository's AI-Native lifecycle: refresh main and actionable issues/PRs; check dependency and approval gates; inspect the shared CPT/Custom Tables contracts and current implementation; freeze a bounded contract; implement one milestone; perform scoped verification; capture Runner Benchmark work; reconcile README/state/changelog; and continue only after the milestone's gates pass.

Proposed typed abilities (names remain subject to the canonical Ability registry): list/read/schema, draft, validate, impact-preview and apply. AI output is untrusted data. AI may create a proposal/diff and explain affected targets; it must not directly activate, execute, publish or bypass Policy. Applying a proposal requires the same server-side validation, capability/Policy checks and explicit human confirmation as the UI. Record an audit event and provide revision-based rollback. No AI path may invoke PHP, shell, SQL, remote execution or arbitrary callbacks.

### Bounded delivery sequence and exit gates

| Milestone | Scope | Exit gate |
|---|---|---|
| **CC-A — Contract and dependency closure** | Inspect current shared CPT list/editor components, Custom Tables contract/runtime, breakpoint registry, Custom Code storage and ADRs. Freeze schema ownership, statuses/lock model, hook mapping, targeting grammar, language capability matrix, permissions, migration/rollback and reference-library policy. | Accepted module contract; no duplicated CPT UI or storage owner; managed-table dependency is explicitly ready or the later storage milestone remains blocked. |
| **CC-B — Managed storage and legacy cutover** | Define Custom Code's managed table through the Custom Tables owner; preserve old IDs/rows; implement reversible import/cutover only after the table lifecycle gate is authorized. | Round-trip, interrupted migration, rollback, no data loss, no duplicate output, legacy PHP remains inert. |
| **CC-C — Shared list workspace** | CPT list table, 14 columns/default visibility, counted views, row/bulk actions, filters, saved preferences and accessible empty/loading/error states. | Exact list contract, permission-safe lifecycle actions, counts/filter consistency, keyboard/browser coverage. |
| **CC-D — Shared New/Edit and editor** | Shared CPT editor configuration, sidebar options, code editor, language modes, safe validation/formatting, find/replace/shortcuts, save/dirty state. | Shared renderer proof; no duplicate editor; language mode and validation behavior tested; no execution on edit/preview. |
| **CC-E — Placement and conditions** | Eight hook placements, typed Display On rules, AJAX selectors, admin screen targeting, breakpoint registry integration and optional WooCommerce contexts. | Per-context WordPress runtime/browser evidence, server-side revalidation, no duplicate output, fail-closed unsupported context behavior. |
| **CC-F — Tags, revisions, import/export and library** | Reusable tags, revision/diff/restore, safe JSON portability, curated help-library browse/search/import and provenance. | Licensed/attributed entries, dry-run conflict safety, permission/audit coverage, restore and rollback evidence. |
| **CC-G — AI-Native proposals** | Read/list/schema abilities, draft proposals, validation, impact preview, approval-gated apply, audit and rollback. | AI cannot bypass Policy or execute; approval, audit, rollback and affected-target evidence pass. |
| **CC-H — Integrated acceptance** | End-to-end reference snippets across supported languages, placements, conditions, devices, tags, revisions and import/library workflows. | Required exact-head CI, package/upgrade compatibility and reference workflow evidence; only verified language/runtime rows may be claimed supported. |

**Critical path:** CC-A → (Custom Tables lifecycle gate) → CC-B → CC-C/CC-D → CC-E → CC-F → CC-G → CC-H. CC-C and CC-D may be built only after their shared UI contracts are confirmed; avoid parallel writers on the shared editor, list-table, module storage or Ability registry.

### Change-impact and verification plan

- **Affected:** Free Custom Code, Custom Tables owner contract (dependency only), shared CPT list/editor components (reuse/extension contract), Layout breakpoint registry, shortcode/rendering, documentation and user data migration.
- **Unaffected by this planning addendum:** Pro entitlements, existing snippet output/runtime, production sites, unrelated modules.
- **Risks:** arbitrary-code/XSS/RCE, language/runtime confusion, theme hook absence, duplicate output, search enumeration, stale condition targets, table migration/data loss, unlicensed library code, inaccessible editor/list.
- **Migration/recovery:** preserve old option and IDs until verified cutover; no destructive cleanup before backup/round-trip verification; retain an inert fallback and deterministic rollback.
- **Verification:** define unit, permission, migration, WordPress runtime, browser accessibility, package and upgrade evidence per milestone. No implementation or tests are claimed by this plan update.
- **Runner Benchmark impact:** none for this documentation-only addendum. Each implementation milestone must register required CI/runtime/browser work before execution; authorization-gated managed DDL/runtime evidence remains blocked until its owning gate permits it.
