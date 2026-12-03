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
