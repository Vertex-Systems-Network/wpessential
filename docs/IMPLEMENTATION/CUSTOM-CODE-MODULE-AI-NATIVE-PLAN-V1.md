# Custom Code module — AI-Native plan V1

Status: active migration; feature expansion planned. Owner direction: 2026-12-02.

**Canonical requirements:** [Custom Code owner requirements V1](CUSTOM-CODE-OWNER-REQUIREMENTS-V1.md). The owner requirements define functional expectations; this plan and accepted architecture decisions define implementation sequencing and technical boundaries.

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
- The Free/Pro boundary is resolved for storage: snippets use a fixed, plugin-internal table owned by Free Custom Code and provisioned through the existing Free Platform migration lifecycle.
- This internal module table is separate from the user-facing Custom Tables Builder in Pro. Free Custom Code must not call Pro code, copy the Pro module, expose generic DDL/SQL, or register its internal schema as a user-created managed-table definition.
- The Free migration system is the canonical owner for this fixed plugin schema. Custom Code owns its schema definition, repository adapter, stable migration identity and retention policy; it does not introduce a second migration engine.
- The storage ownership contract is documented in [CUSTOM-CODE-DATA-STORE-CONTRACT-V1.md](CUSTOM-CODE-DATA-STORE-CONTRACT-V1.md). The source-grounded four-table schema and legacy import/cutover freeze are documented in [CUSTOM-CODE-SCHEMA-FREEZE-V1.md](CUSTOM-CODE-SCHEMA-FREEZE-V1.md). Both are decisions only; no physical table or data migration is implemented.
- Preserve existing snippet records and stable identifiers from wpessential_site_kit_snippets. Define an idempotent import, verification, single-source cutover and rollback before changing the canonical read/write path. Legacy PHP/unknown rows stay preserved and inert.
- CC-B may start only after the exact schema, migration sequence, adapter limits, import checkpoints, failure retry and rollback are frozen against current Free source contracts. Do not issue DDL or migrate user data as part of CC-A.

### Free/Pro boundary decision

The current repository split confirms that Custom Code is Free-owned and the user-facing Custom Tables Builder is Pro-owned. Requiring the Pro builder would violate the Free product promise. The accepted engineering interpretation is a fixed internal Custom Code schema using Free's existing Platform migration lifecycle. This keeps the module Free without claiming that it is a user-configurable custom table.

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
| **CC-A — Contract and dependency closure** | Inspect shared CPT list/editor components, Free migration lifecycle, breakpoint registry, Custom Code storage and ADRs. Freeze the Free-owned fixed internal table boundary, statuses/lock model, hook mapping, targeting grammar, language capability matrix, permissions, migration/rollback and curated-library policy. | Storage ownership decision and data-store contract accepted; no Pro runtime dependency or duplicated CPT UI. CC-B still requires exact schema/import/recovery freeze against source. |
| **CC-B — Fixed internal storage and legacy migration** | Four tables and idempotent bootstrap DDL are merged in PR #1696; scoped repository in #1697; preflight in #1698. This branch adds an explicit permission/nonce-protected resumable copy and source verification. Import progress UI and the separate runtime cutover/rollback gate remain pending. | DDL retry is safe after partial failure; repository respects site/network scope; interrupted import and digest restart preserve all source rows; exact mapped-row verification passes; legacy PHP/unknown rows remain inert. Runtime still reads the legacy source until a separately reviewed cutover. |
| **CC-C — Shared list workspace** | CPT list table, 14 columns/default visibility, counted views, row/bulk actions, filters, saved preferences and accessible empty/loading/error states. | Exact list contract, permission-safe lifecycle actions, counts/filter consistency, keyboard/browser coverage. |
| **CC-D — Shared New/Edit and editor** | Shared CPT editor configuration, sidebar options, code editor, language modes, safe validation/formatting, find/replace/shortcuts, save/dirty state. | Shared renderer proof; no duplicate editor; language mode and validation behavior tested; no execution on edit/preview. |
| **CC-E — Placement and conditions** | Eight hook placements, typed Display On rules, AJAX selectors, admin screen targeting, breakpoint registry integration and optional WooCommerce contexts. | Per-context WordPress runtime/browser evidence, server-side revalidation, no duplicate output, fail-closed unsupported context behavior. |
| **CC-F — Tags, revisions, import/export and library** | Reusable tags, revision/diff/restore, safe JSON portability, curated help-library browse/search/import and provenance. | Licensed/attributed entries, dry-run conflict safety, permission/audit coverage, restore and rollback evidence. |
| **CC-G — AI-Native proposals** | Read/list/schema abilities, draft proposals, validation, impact preview, approval-gated apply, audit and rollback. | AI cannot bypass Policy or execute; approval, audit, rollback and affected-target evidence pass. |
| **CC-H — Integrated acceptance** | End-to-end reference snippets across supported languages, placements, conditions, devices, tags, revisions and import/library workflows. | Required exact-head CI, package/upgrade compatibility and reference workflow evidence; only verified language/runtime rows may be claimed supported. |

**Critical path:** CC-A → (schema freeze V1) → CC-B → CC-C/CC-D → CC-E → CC-F → CC-G → CC-H. CC-C and CC-D may be built only after their shared UI contracts are confirmed; avoid parallel writers on the shared editor, list-table, module storage or Ability registry.

### Change-impact and verification plan

- **Affected:** Free Custom Code, Custom Tables owner contract (dependency only), shared CPT list/editor components (reuse/extension contract), Layout breakpoint registry, shortcode/rendering, documentation and user data migration.
- **Unaffected by this planning addendum:** Pro entitlements, existing snippet output/runtime, production sites, unrelated modules.
- **Risks:** arbitrary-code/XSS/RCE, language/runtime confusion, theme hook absence, duplicate output, search enumeration, stale condition targets, table migration/data loss, unlicensed library code, inaccessible editor/list.
- **Migration/recovery:** preserve old option and IDs until verified cutover; no destructive cleanup before backup/round-trip verification; retain an inert fallback and deterministic rollback.
- **Verification:** define unit, permission, migration, WordPress runtime, browser accessibility, package and upgrade evidence per milestone. No implementation or tests are claimed by this plan update.
- **Runner Benchmark impact:** none for this documentation-only addendum. Each implementation milestone must register required CI/runtime/browser work before execution; fixed internal table DDL/runtime evidence remains gated on CC-B's schema and recovery freeze.


## CC-B progress — repository, preflight, resumable import and progress UI (2026-12-14)

PR #1697 added the scoped repository and immutable revision writes; #1698 added read-only preflight; #1699 recorded the owner requirements; and #1700 added bounded, resumable legacy copy with source-drift detection and exact-row/digest verification. PR #1701 then added the read-only status panel with explicit start/resume/restart/pause/verify controls. It merged as `a2e9ff476c936102a8393f4944e32f1660a1a0b1` after all nine exact-head workflows passed, including WordPress E2E Audit (58/58 on retry) and Browser E2E. The legacy option remains the active authoring and rendering source. No production import, runtime cutover, deletion or code execution has occurred.

## CC-C1 — table-backed list read API (complete)

Architecture discovery confirmed that CPT and Taxonomy render their rows in PHP and then enhance the table through the shared `admin-ui/src/core/table.ts` toolkit, exported for other screens by `admin-ui/src/ui.ts`. That toolkit currently filters the rows present in the DOM; it does not fetch server pages or global status counts. Custom Code has a scoped repository with bounded SQL pagination and counts, so this increment supplies a capability/nonce-protected read endpoint and a strict list projection first. PR #1702 completed this API at merge commit `a1baeb088b4256a6f97aca36f14d9a256e7a2b11` (exact source head `5b332ddc61b75bde255cf2711511506ef3b0530b`). All nine required exact-head workflows passed. The response contains bounded, scoped row metadata and counts only; it does not include source code, legacy payload or raw targeting rules.

The endpoint supports bounded page size, All/Active/Inactive/Draft/Locked/Trash views, search, language, hook location, priority/date range and whitelisted sorting. It returns list metadata and true repository counts; snippet source, raw legacy records and raw targeting rules are excluded. This endpoint does not alter the current legacy authoring/rendering path and has no write operations.

**Completed gate:** exact-head PHP/PHPCS/PHPStan/PHPUnit, shared AJAX capability/nonce, WordPress E2E, architecture, compatibility, package, governance and changelog passed for PR #1702. The API remains read-only and does not change the legacy authoring/rendering path.


## CC-C2 — server-backed shared list UI (active, read-only)

The Custom Code admin screen now has a managed-snippets table rendered in the shared CPT list-table style. The shared toolkit accepts a generic remote data source and delegates page, search, status view, sort and filter requests to the bounded list API. It retains the existing client-side behavior for all current CPT, Taxonomy and builder tables.

The default visible columns are Name, Description, Language, Priority, Hook Location, Shortcode, By and Date. Devices, Display On, Tags, Revisions, Status and Created At are available as hidden columns. Saved column preferences, status tabs with API-provided counts, server pagination, search and whitelisted sorting are supported. Language, Hook Location, bounded priority filtering, Date and Date Range controls are wired to the read API; Date, Hook Location and Language start enabled. List text is inserted through DOM text nodes.

The existing legacy editor and import panel remain available below the managed list inside a disclosure. This increment does not add row actions, bulk mutations, new/edit authoring, source display, execution, import cutover or production-data changes.

**Known gaps for follow-up:** device and Display On filters need structured server query contracts; Tags have no repository relationship in the list response; By currently shows an author ID because the safe projection does not resolve display names; Shortcode shows the stable shortcode key without a copy action; Revisions and targeting summaries are metadata only. These are partial list affordances, not completion of those module requirements.

**Validation gate:** exact-head TypeScript/admin build and lint, PHP quality, shared table regressions, WordPress E2E, Browser E2E, architecture, compatibility, package, governance and changelog must pass before merge. The broader Custom Code roadmap remains open.

## CC-C2.1 — shared numeric priority range (in progress)

The shared list-table toolkit now has an opt-in bounded numeric range control so remote lists can request arbitrary minimum/maximum values without replacing local filtering behavior. Custom Code configures this shared control for Priority and maps the submitted bounds to the existing bounded read API. The default remains hidden in Screen Options, matching the previous Priority filter's optional state. The implementation adds browser coverage for the `priority_min`/`priority_max` payload; no writes, persistence, source display, runtime cutover or PHP execution are introduced.

**Runner Benchmark impact:** RB-0161 is an immediate merge-required exact-head batch, estimated 45 minutes, with synthetic WordPress/browser fixtures only. It covers shared-table regression, TypeScript build/lint, PHP quality, WordPress E2E, Browser E2E, architecture, compatibility, package, governance and changelog. No production data or code execution.
