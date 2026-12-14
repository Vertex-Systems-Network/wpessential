# WPEssential

## Current AI-Native Development Progress

- **Main anchor:** `a2e9ff476c936102a8393f4944e32f1660a1a0b1` (2026-12-14).
- **Custom Code requirements:** [Owner requirements V1](docs/IMPLEMENTATION/CUSTOM-CODE-OWNER-REQUIREMENTS-V1.md); implementation stages and current status are tracked in the linked AI-Native plan and issue #1659.
- **Active work:** Issue [#1659 — Custom Code Free](https://github.com/Vertex-Systems-Network/wpessential/issues/1659); storage contract #1693, schema #1695, DDL #1696, scoped repository #1697, import preflight #1698, requirements #1699, importer #1700 and import progress UI #1701 are merged.
- **Milestone:** CC-A and CC-B storage/import foundations are complete. CC-C is beginning with a bounded, permission-protected table-list read API over the scoped repository. The shared CPT list toolkit exists, while its current client-side filtering assumes rows are already in the DOM; server pagination and globally correct status counts must come from the repository.
- **State:** PR #1701 added explicit legacy preview, ten-row import progress/resume/restart and verification; it did not import production data, switch runtime storage or execute code. The new list API returns only list-safe metadata, paginates/counts in the database, and omits source code, raw legacy payload and raw targeting data.
- **Latest evidence:** PR [#1701](https://github.com/Vertex-Systems-Network/wpessential/pull/1701) merged as `a2e9ff476c936102a8393f4944e32f1660a1a0b1` after all nine exact-head workflows passed, including WordPress E2E Audit (58/58 on the successful retry), Browser E2E, Architecture and CI Complete.
- **Next gate:** Pass exact-head PHP/PHPStan/PHPUnit, AJAX authorization, WordPress persistence/E2E, architecture, compatibility, package, governance and changelog checks for the Custom Code list read API. Then connect the server-paged response to the shared CPT table toolkit. Runtime cutover and production import remain separately gated.




**2026-12-12 — PR #1688 / WPEssential 3.3.4 candidate:** The shared configuration-driven CPT/Taxonomy editor, taxonomy search, Supports/Labels controls and section-width follow-ups are staged with version/readme/package metadata. Exact-head Browser E2E `c16a136` passed 48 tests and found one stale Diagnostics disclosure locator (`Explicit overrides`); the shared helper correction is staged for the next exact-head run. PR #1687 account activation/gating has Browser E2E and WordPress Audit passing; integration is pending. Release readiness remains unverified.

**2026-12-10 — PR #1688 CPT/Taxonomy editor consolidation in progress.** Both New/Edit routes now call the same `BuilderEditorScreen` renderer with field, title, description, choice, visibility and action data from `CustomPostTypeEditorConfig` or `TaxonomyEditorConfig`. The renderer owns option sections and ordinary controls; the shared widget file owns compound controls. Taxonomy scripts bind to server-rendered controls instead of constructing parallel sections. Saving and WordPress registration remain with their respective modules. TypeScript, JS/CSS lint and admin build pass locally; PHP Quality and both module runtime gates passed on the first revision. WordPress 7.2 compatibility coverage is added to address the newly outdated Plugin Check marker; the next exact-head browser/compatibility matrix must pass before integration.

Owner schema follow-up: CPT and Taxonomy use normalized `type`, `label`, `description`, `options` and declarative `visibility` data, with one renderer and one Labels schema/binder. Taxonomy's separate placeholder/status/reset presentation is removed; both editors use the same Labels controls and generate/reset behavior. Save/import adapters retain their original payload contracts. Local fixture inventory checks preserve 98 CPT and 74 Taxonomy control IDs (Taxonomy automatic labels now uses the common select), and pass shared renderer/default/escaping/native-save contracts plus common label/visibility/persistence checks. Browser execution and exact-head hosted gates remain pending; PR #1688 remains draft.

**2026-12-05 — PR #1685 CPT editor and permissions follow-up.** Align editor settings and media preview, group permalink and REST controls, and add installed REST controller and route callback providers. Per-capability roles and individual users are scoped to each CPT. Local browser, PHP projector and WordPress runtime checks pass. Hosted CI is required for integration.

**2026-12-05 — PR #1685 CPT naming, Labels and Supports follow-up.** Added advisory character counts, aligned CPT option descriptions, and moved the danger-styled Labels reset before the option count. Custom support options accept a saved description, with Notes aligned to the Supports grid. Local build, typecheck and lint pass. Fresh hosted checks are required before merge.

**2026-12-05 — T09 / PR #1685 CPT menu, support and UI follow-up:** CPT menu placement now selects from existing WordPress admin menus instead of a numeric position. Menu icons have exclusive Dashicon and Media Library image/SVG modes; custom supports render as checked, readable options, and Notes only appears when Editor support is enabled. Removed the Settings level caption, right-aligned the editor return action, expanded human-readable option guidance, and refined field spacing. Typecheck, JS/CSS/package lint, admin build and diff checks pass; PHP is unavailable locally. Push and require fresh exact-head hosted CI.

**2026-12-05 — T08 / PR #1685 UI follow-up:** The latest screenshot pass adds plain three-column CPT taxonomy checkboxes without option descriptions; editable, unique, hyphenated CPT keys with WordPress-style numeric collision suffixes; and a complete 37-key Labels tab with tab-level Reset and per-field Reset/Generate actions. Sticky arrow-paged tabs, paired Behavior descriptions/switches, and the shared 40px WPEssential page frame remain in scope. Local typecheck, JS/CSS lint, admin build and diff checks pass; local PHP/E2E dependencies are unavailable. Push for fresh exact-head hosted verification; keep PR #1685 draft.

**2026-12-03 — CPT/Taxonomy workspace and history accepted:** PR #1676 exact head 98c8ef1b87d9024aba6e5755d3428420dbdf9258 passed all 11 workflows (PHP Quality 47174285856, Changelog 47174286067, Architecture 47174285916, Compatibility 47174285997, Taxonomy 47174286023, Governance 47174285922, Package 47174286069, CPT 47174286138, Browser 47174286013 45/45, WordPress E2E 47174285996, CI Complete 47174286022); merged b410bd815268fd37ee003525b4b7a094b3b5068d; #1675 closed. PR #1678 exact head d03cf5dcd708f5290a3e6f35863f905ae420c6fa passed 11/11 (Governance 47174366558, Changelog 47174366471, CPT 47174366532, Taxonomy 47174366643, Package 47174366479, Compatibility 47174366482, PHP Quality 47174366626, Architecture/MySQL 47174366777, Browser 47174366457 45/45, WordPress E2E 47174366707, CI Complete 47174366434). Parent main merge tree equals tested #1676 source; no intervening source changes; merged e9c48a82c770e856dbfa02ced57e83ba0698db00, exact tested tree 5f0e48abc4f875f56190bc77373cf1eac7e017f0. Main push PHP Quality 47177889361 and Compatibility 47177889216 passed; #1677 closed. Legacy unknown history limitations remain.

**2026-12-03 — T08 / CPT adaptive labels candidate:** T08 second bounded tranche: CPT label generation now uses the editor templates at the canonical projector, with automatic opt-out, hierarchy-aware parent labels, preserved explicit overrides (even exact matches), per-field state/reset and browser/projector regression assertions. Source f554e1e stacked on REST PR #1679 head 56ba5af. Existing absent automatic_labels uses documented default; explicit false remains native. RB-0151 pending exact-head; no production data migration. Remaining CPT UI import, trusted meta-box provider, typed structured support argument schemas.

**2026-12-04 — Adaptive CPT labels accepted:** PR #1680 exact head 8c883f10ff4f54c861a18c89c74effe416ce70b5 passed all 10 workflows: Changelog 47182201125, Governance 47182201122, PHP Quality 47182201329, Compatibility 47182201070, Package 47182201067, CPT Runtime 47182201118, Architecture 47182201064, Browser 47182201161, CI Complete 47182201075, WordPress E2E 47182201436; zero unresolved reviews and accepted parent tree matched. Merged 7042e2ee0ebf5c34d49a14971da9f9a7c1910e86. #1495 remains open.

**2026-12-04 — CPT/Taxonomy usability refinement and incremental changelog:** Reconcile #1683 with accepted adaptive labels #1680 without overwriting the canonical label policy, frontend explicit/default states or regression tests. #1683 earlier TypeScript TS2322 was corrected in a52319f; #1681 latest 6679478 fixes module PHPCS, blocked preview feedback and editor audit readiness, awaiting CI. No production mutation.  Owner follow-up sidebar screenshot: classify editor controls by purpose rather than append order. Publishing first; separate editor preferences, navigation/timeline, activity/history and export cards; original actions retained, save primary, dates/author readable, no duplicate lock help. Paired DOM tests and incremental changelog updated. PR #1683 exact-head acceptance pending.  Owner screenshots / issue #1682 / PR #1683: shared CPT/Taxonomy UI refinement staged in 7e288eb and 6dc3e1d. Independent content/settings/navigation grid cards, sticky vertical sections and Wizard timeline, validation focus/scroll/dismiss and flat disclosure, viewport-anchored help arrow, field-specific descriptions, highlighted revision setting changes, existing canonical form and policies preserved. Mandatory incremental changelog rule in AGENTS.md and changelog/README.md plus CI synchronize gate; no released entries rewritten. Changelog 1/7 initially passed; exact-head remaining browser/runtime/architecture CI needed; audit all descriptions and responsive visual geometry. No production changes. #1680/1681 remain open; #1681 0ec295c repairs 20 PHPCS array errors with changelog. Integrate sibling branches in verified order, reconcile shared source/state without losing changes.

**2026-12-04 — T08 REST policy accepted:** PR #1679 exact head 56ba5aff7d4e1676d67c81d06355f8fa8a9a838d passed 11/11: Governance 47179063204, Changelog 47179063189, PHP 47179063023, Architecture 47179063057, CPT 47179063196, Taxonomy 47179063045, Compatibility 47179063086, Package 47179063244, Browser 47179063103, WordPress E2E 47179062893, CI Complete 47179063186; zero behind, no unresolved reviews; merged bb310b2ef2320624c50b40ec5386c7b15e038c7c. #1495 remains open.

**2026-12-03 — T08 / CPT REST policy candidate (historical):** Owner confirmed T08 maps to Issue #1495. Source audit: template lock, effective args preview, URL preview, custom fields/page attributes/post formats supports, rewrite on/off and custom slug already exist (8/16 control families). Native REST controller, autosave, revisions provider IDs and late route boolean staged in caa0ac0; native-only catalog, runtime/export mapping, existing permissions/save/revision pipeline, no schema migration. Remaining: CPT UI import, trusted meta-box provider, adaptive labels semantics and provider-schema feature args. Exact-head CI required; no completion or parity claim.

**2026-12-03 — CPT/Taxonomy revision history candidate (historical):** PR #1678 head 41b9e235: PHP Quality/Architecture failed on redundant nullsafe property access; WordPress E2E/Package failed at boot because migration ID 007a violates canonical NNN.slug. Corrected author lookup and assigned canonical 090.create-definition-revisions / sequence 900. Added persisted migration-ledger regression and expanded feature/fix/compatibility changelog. Fresh exact-head CI required. PR #1676 head 6759060 WordPress E2E 47170717408 now PASS; 9/11 workflows passed, Browser Accessibility and CI Complete still running at observation.  PR #1678 initial exact head 173e1487: PHP Quality 47172582140 and Taxonomy Runtime 47172581965 stopped on PHPCS multiline array_map call signature (three errors); formatting corrected, fresh exact-head evidence required.  PR #1676 exact head 675906068c1bcfe633d054d81c70e30194e7c83e: 8/11 workflows passed (PHP Quality 47170717428, Platform Compatibility 47170717477, Architecture 47170717416, Changelog 47170717346, Governance 47170717504, CPT Runtime 47170717229, Taxonomy Runtime 47170717518, Package 47170717410); WordPress E2E 47170717408, Browser Accessibility 47170717889 and CI Complete 47170717396 still running at last observation. Issue #1677 / draft PR #1678 stacks on #1676: scoped Definition history migration, transactional snapshots with trusted actor attribution, author display, paginated history, comparison and settings restore via existing save policy staged in 012d0b7, a5e8c31 and 173e1487. MySQL and packaged browser regression assertions added; not executed locally or certified. Old overwritten revisions and pre-tracking authors cannot be reconstructed. Keep draft; merge #1676 first only when exact-head green, reconcile against fresh main, then verify history candidate under RB-0149 before merge. No live database or mail operation.

**2026-12-03 — CPT/Taxonomy browser regression repair:** PR #1676 head 6759060: WordPress E2E and eight other workflows passed (9/11); Browser Accessibility 47170717889 reported 41/45. Fixed ambiguous Editor support and duplicate revision metadata selectors, and explicitly selected Essential behavior for REST interactions after search. Parent repair 98c8ef1 integrated into history branch; all assertions preserved; fresh exact-head CI required.

**2026-12-03 — CPT/Taxonomy export and revision metadata continuation:** Owner continuation: shared PHP highlighting/plain-text and capability/nonce-protected single-recipient email export staged; actual persisted creation/update timestamps exposed in WordPress site time. Actor attribution and complete revision history/compare/restore are not implemented; existing definitions retain only current payload, and the original UI slot forbids schema mutation. Require separate bounded persistence scope, migration, transactional history and exact-head evidence; do not infer historic snapshots or authors. Head 81beba0 failed TypeScript hidden-property typecheck and PHPCS associative-array layout; both corrected; fresh CI required. No live email sent or production DB changed.

**2026-12-03 — CPT/Taxonomy editor workspace staged:** Issue #1675 / PR #1676: shared CPT/Taxonomy editor workspace with required markers using toolkit danger token; sticky lifecycle/status/actions/lock/levels/Wizard settings rail; Basics remains above level-aware section tabs with optional All sections overview (initial view). Existing form, controls, payload, permissions and validation retained. Expert is the existing third settings level. Responsive and keyboard/setting-search/validation integration, packaged tests. Exact-head CI pending RB-0148.

**2026-12-03 — CPT/Taxonomy full-width layout accepted:** PR #1674 exact head 3c3eb1af4c0e27c5c320593766f8f7b883457953 passed 7/7 applicable workflows: CI Complete 47149300242, WordPress E2E 47149300530 (57/57), Browser E2E Accessibility 47149300612 (43/43), Changelog 47149300552, Governance 47149300768, Package 47149300452, Architecture 47149300808. Merged 978c3e0f4802e9633eb693683ff757350c759516; Issue #1673 closed. CPT/Taxonomy Add/Edit and list panels fill available width; desktop and narrow viewport regression accepted.

**2026-12-03 — Custom Code native editor accepted / workspace counters staged:** PR #1671 corrected exact head f29c688c552a1ab522272fb7f346e1a602d5bbce passed 9/9 required workflows: PHP Quality 47142209897, Platform Compatibility 47142209885, Governance 47142209847, Changelog 47142209899, Architecture 47142209886, Package 47142209889, WordPress E2E 47142210004 (57/57), Browser Accessibility 47142209890, CI Complete 47142209998; merged 8b013c4f289a7843d1811ea38ef6f8174acdf541. Native editor and invalid-save preservation accepted. Workspace counters increment: status, language and location option labels count the editable saved rows (including pending metadata edits, excluding new unsaved placeholders and protected rows); counts remain independent of current filters. Clear filters resets search and all three selectors, restores list and focus. No storage or execution change. Full JavaScript syntax rejection is not claimed. Exact-head CI pending (RB-0146).

**2026-12-03 — Custom Code editor progress:** PR #1670 exact head 05384da87835b892d061b06858a824d3057d1506 passed 9/9 workflows; WordPress E2E 47131370104 passed 57/57; merged 4fa1be61f2bba80526c8854bbfbb6996cb3c00fe. Issue #1659 remains open. Native syntax editor and server validation staged; no completion or release claim pending CI.

**2026-12-03 — Custom Code focused editor (T05 / #1659):** T05 working scope: Issue #1659, bounded focused editor increment. Reuses the existing snippet form, row IDs, capability and nonce checks, and canonical storage; single-row focus mode, return to list, dirty state/leave-page protection, Ctrl/Command+S, duplicate-submit guard and paired browser persistence assertions. No server execution, storage migration, new dependency, or PHP/AI executor; dedicated syntax-aware editing and validation remain open. Exact-head CI pending (RB-0144).

**2026-12-03 — T04 Gutenberg native control parity complete (#1656):** PR #1668 exact head 6be53e86b73dea1f2ef36644d04ac35b94f25142 passed all 9 required workflows: Governance 47114275333, PHP Quality 47114275403, Architecture 47114275500, Platform Compatibility 47114275495, Changelog 47114275340, Package 47114275388, Browser E2E 47114275374, WordPress E2E 47114275494 (57/57), CI Complete 47114275429. Merged as d592e3b45ac734105c409fa5f3bc2f5d0e35cdc8; issue #1656 closed. WP14 #1627 remains owner-deferred. Native responsive spacing/border, legacy value preservation, custom units, consolidated Advanced attributes and editor/frontend parity passed paired acceptance. No production migration, full product parity or release claim.

**2026-12-03 — Shared Customizer sections in progress:** The paired theme's 157 field keys were compared with Site Tools Kit; 155 were present and `header_shadow` / `motion_preset` are now added. Canonical Kit controls are moving into the theme's existing Customizer sections, removing duplicate controls and the extra Kit panel. Cross-screen change alerts continue to use the shared option revision.

**2026-12-03 — Custom Code workspace filters:** The Free snippet list filters saved rows by type and placement as well as search and status. Existing code and storage stay unchanged; dedicated editing and validation remain planned.

**2026-12-03 — Kit Advanced organization:** Advanced controls are grouped by layout, motion, background, border, responsive visibility, accessibility, attributes and custom CSS. The HTML anchor and legacy custom classes are preserved while duplicate native Advanced controls are disabled.

**2026-12-03 — Free Custom Code workspace:** Reference-plugin research is mapped to the Free implementation plan. The first workspace increment adds live search, status filtering and concise help above the existing snippet editor; saved rows and runtime semantics remain unchanged.

**2026-12-03 — Kit inspector field controls:** Responsive breakpoint icons and unit menus sit beside each range label, matching the Site Tools Kit interaction while retaining Kit-defined units and saved responsive values.

**2026-12-03 — Custom Code UI correction in progress:** The standalone Custom Code screen now uses the full admin content width. A browser geometry assertion guards against the former 240px column layout.

**2026-12-03 — Custom Code is Free:** The independent Custom Code module preserves existing snippets. Its editor, workflow and AI-Native development plan is entirely Free, as specified in [Custom Code module plan](docs/IMPLEMENTATION/CUSTOM-CODE-MODULE-AI-NATIVE-PLAN-V1.md).

**2026-12-03 — Gutenberg control alignment complete (bounded T04):** Responsive breakpoint pickers sit beside field labels, length units follow Site Tools Kit, and native BoxControl and BorderControl edit existing responsive Kit values. Advanced panel consolidation accepted in merged PR #1668.

WPEssential is a modular WordPress application platform for structured data, automation, integrations, admin tooling, workflows, and AI-ready operations.

Project website: **https://wpessential.org**

> **Repository split (2026-11-14):** WPEssential Pro now lives in its own repository,
> [Vertex-Systems-Network/wpessential-pro](https://github.com/Vertex-Systems-Network/wpessential-pro), with full history.
> This repository holds the Free plugin only: Platform/Kernel, the Custom Post Types and Taxonomies modules, the Core admin UI and the WordPress.org package.
> Pro development and CI use a Free checkout at `../wpessential`. The Free and Pro ZIPs built after the split are byte-for-byte identical to the ones built before it.


**WP15 Site Tools Kit UI refinement (2026-11-30):** Owner findings 1–11 are implemented and reconciled in [`SITE-TOOLS-KIT-UI-REFINEMENT-PLAN-V1.md`](docs/IMPLEMENTATION/SITE-TOOLS-KIT-UI-REFINEMENT-PLAN-V1.md) and the ADR-0239 roadmap. PR [#1628](https://github.com/Vertex-Systems-Network/wpessential/pull/1628) merged as `2f9e5377`. Exact source head `23e61599` passed all 8 required workflows; WordPress E2E `46375905541` passed 55/55, including custom viewport/media icon persistence, responsive CSS/Gutenberg breakpoint controls, and Customizer sidebar geometry. WP14 #1627 / RB-0141 remains pending by owner instruction until resumed.

**WP14 accessibility (2026-11-29):** PENDING by owner instruction after WP15 closeout; resume only when the owner directs. GitHub Issue #1627 and runner RB-0141 remain the reference for resumption; implementation branch `implementation/adr-0239-wp14-accessibility-v1` is based on main `c7220abf`. The existing Site Tools Kit owns five preferences: skip link, visible focus ring, reduced motion, link underlining, and contrast mode. Staged implementation and demo-page axe coverage are preserved for later; exact-head CI is the merge gate. This does not claim full-site WCAG conformance.

**WP11 content width (2026-11-29):** PR #1624 merged as `69c2fd22`; docs closeout #1625 / PR #1626 merged as `c7220abf`. Exact source head `45f56ea7` passed all 8 required workflows including WordPress E2E 54/54. Posts and Pages support Default (Kit) or validated Custom width; editor canvas and frontend apply the saved override, and reset restores Kit/theme inheritance.

**WP12 editor/theme parity (2026-11-29):** Free PRs #1618 and #1619 are merged as `ddd01b92` and `47f61287`. Both exact heads passed 4/4 required workflows, with WordPress E2E 53/53 each. Real `wpessential/blog-hero` pattern styles match between the editor iframe and front end at a matched viewport. Companion theme issue #136 closed without code changes; docs closeout #1620 merged as PR #1622.
## Milestone Table of Contents & Overall Progress

This roadmap is derived from repository evidence. **Progress is milestone-scoped and does not imply full product parity, production deployment or GA.**

**Overall terminal milestone completion (equal-weight): `5 / 10 = 50%`.** Active/partial milestones: **3 / 10** (M6-M8). Full-parity/release milestones not promoted: **2 / 10** (M9-M10).

**Core UI toolkit checkpoint (outside the 10-milestone completion score):** ADR-0230 adds the WPEssential Core admin shell. It includes a Dashboard, a Free + Premium module manager with an on/off switch per module, a module overview page for each of the 29 surfaces, and System Status. These pages are built from the `Platform\Admin\Ui` toolkit, which is designed in Figma on the pages "WPEssential Core" and "WPEssential Core · UI Toolkit". The toolkit is applied to the five 100% module screens: Taxonomies, Custom Fields, Relations, Query and Admin Columns. Milestone progress bars remain unchanged.

**Framework Connect checkpoint (outside the 10-mileston…30558 tokens truncated…packaged Taxonomy path remains functional when Surface 30 Pro implementation is physically absent: role-impact diagnostics fail visibly to `unavailable`, not fatally or through a hidden Free→Pro source dependency;
- Issue #908 / merged PR #909 proves the separated Free+Pro Surface 30-backed role-impact path remains green after Roles and the other currently implemented premium modules are canonically `edition: 'pro'` and routed through the entitlement-aware activation policy;
- RC1 Lane A changed no Taxonomy source and retained packaged Taxonomy regression evidence on the same exact candidate;
- taxonomy-key migration planning exists, but **execution remains blocked by design** pending separate explicit safety authorization;
- generic package/import-export orchestration remains Surface 26-owned;
- machine full-parity `RUNTIME_CERTIFIED` and `PRODUCT_PARITY_CERTIFIED` remain unpromoted.

Current lane: **Taxonomy Builder Runtime Gap Closure V1 is complete and PASS-certified for the accepted bounded V1 owner-runtime scope; RC1 regression guard also passed**. No dependency-ready Surface 2 implementation slice remains in the current queue. Full-parity machine runtime/product-parity lifecycle, taxonomy-key migration execution and generic package orchestration are separate gates and are not implicitly authorized by the bounded V1 certification.

## Owner-directed planning waves

Surfaces 11–21 completed their staged planning-to-read-only-runtime progression through Bank seeding/audit/review, Atomic Option Contracts, UX contracts, Post-UX readiness, bounded Runtime Foundation V1, Module/Ability exposure and initial centralized plugin contribution. Issue #904 / merged PR #905 moved those product-Pro contributions behind the physically separate Pro add-on, Issue #908 / merged PR #909 normalized the currently implemented premium manifests to `edition: 'pro'` behind the provider-neutral entitlement-aware activation policy, and Issue #912 / merged PR #913 adds read-only commercial/runtime visibility in the shared Platform diagnostics surface. None of these commercial gates promotes deeper runtime mutation/provider authority. This remains a bounded read-only owner-runtime tranche, not full product parity.

Supervisor Issue #583 established the earlier 11 isolated planning lanes. Hosted coding-agent assignment was attempted after coordination PR #595 but the available GitHub connector returned HTTP 403; no hosted claim became active. Repository precedent was followed through fallback PR #596, and the deterministic planning lanes completed without overlapping writes. Surfaces 19–21 have since advanced through the same reviewed Bank/Atomic/UX/read-only runtime exposure progression as Surfaces 11–18. Surface 23 has a reviewed 65-record Bank and Issue #1465 / PR #1465 completed its Atomic Option Contract/UX acceptance; Surfaces 24–27 remain `UNSEEDED / 0`. Surface 22 has a reviewed 46-record Bank and accepted Atomic Option Contract/UX; Surface 28 has a reviewed 232-record Bank and accepted Atomic Option Contract/UX lifecycle. Runtime remains gated.

### What “full final” means

Neither CPT nor Taxonomy may be reported fully final until that surface explicitly promotes all of the following:

1. reviewed Options Bank with zero unresolved native/market/semantic items;
2. schema-valid Atomic Option Contract with `missing=0` and `unclassified=0`;
3. reviewed UX contract;
4. exhaustive existing-runtime gap matrix;
5. implementation of every accepted missing behavior through canonical owners;
6. applicable Multisite, security, REST/Ability, import/export/migration, accessibility, compatibility and performance evidence;
7. exact-head required runtime/browser/security/parity tests;
8. machine lifecycle `RUNTIME_CERTIFIED`;
9. competitor-parity acceptance `PRODUCT_PARITY_CERTIFIED`.

## Planning / Bank snapshot

Planning certification and runtime implementation are separate lifecycle dimensions.

- Canonical modules planned: **56 / 56**
- README closeout dashboard: **56 / 56 modules listed**
- Current Options Bank and Atomic Option lifecycle truth: `config/product/options-bank-progress.json` and `config/product/atomic-option-contract-progress.json`
- Current Options Bank truth: **31 seeded / 29 NATIVE_AUDITED / 29 MARKET_AUDITED / 29 BANK_REVIEWED / 3354 records** (Surfaces 43 AI Connect and 49 Site Kit seeded 2026-11-20 from their shipped runtime; audits pending).
- Product-parity targets: `config/product/competitor-parity-surfaces.json`
- Current conflict-safe development queue: `config/coordination/agent-work-queue.json`
- No bounded module pass in this README implies full product parity or release readiness.

`config/product/atomic-option-contract-progress.json` records all 56 surfaces in the atomic inventory, with **19 surfaces at or beyond `OPTION_CONTRACT_COMPLETE`**, **18 surfaces exactly at `UX_CONTRACT_COMPLETE`**, **0 surfaces at full-parity `RUNTIME_CERTIFIED`**, and **0 surfaces at `PRODUCT_PARITY_CERTIFIED`**. Machine-readable files are authoritative for lifecycle counts. Bounded runtime/read-only exposure evidence is tracked separately and does not advance this full-parity machine lifecycle unless explicitly promoted.

## Certified runtime / implementation gates

| Gate / Surface | Certified implementation state | Current boundary |
|---|---|---|
| CPT Builder | **RC1 bounded runtime/editor regression evidence hardened / NOT full-parity RUNTIME_CERTIFIED** | No accepted RC1-critical production behavior defect found; full-parity runtime/product certification remains separately gated |
| A — Fields | **PASS — certified native V1 scope** | RC1 Lane B audit required no source change; broader provider/full parity remains gated |
| B — Relations | **PASS — certified native V1 baseline + RC1 active-context auth hardening** | Endpoint mutation context is bound to active WP user/site/network; richer provider/full parity remains gated |
| C — Query | **PASS — certified bounded V1 baseline** | RC1 preserved Query ownership; public execution/full parity remains gated |
| D — Admin Columns | **PASS — certified bounded V1 baseline + RC1 stale-View mutation guard** | Expected View revision must match before Query/Fields delegation; no unbounded mass-edit/provider-wide parity claim |
| E — Dynamic Listings | **PASS — certified bounded V1 baseline** | RC1 audit required no source change; richer async/builder parity remains gated |
| Status Manager | **PASS — certified bounded V1 baseline** | RC1 Lane B audit required no source change; workflow/provider/bulk parity remains gated |
| Taxonomy Builder | **PASS — certified bounded accepted V1 owner-runtime scope + RC1 regression guard** | Full-parity machine lifecycle remains `UX_CONTRACT_COMPLETE`; product parity and taxonomy-key migration execution remain separate gates |
| Custom Tables | **ACTIVE / NOT PASS — bounded runway 90%** | Trusted evidence hardening promoted; managed-table execution remains blocked and Surface 7 is safe-paused |
| Surfaces 11–21 | **BOUNDED READ-ONLY FOUNDATION + MODULE/ABILITY EXPOSURE ACCEPTED IN PRO / NOT FULL-PARITY CERTIFIED** | `get`/`catalog` only when Pro activation is allowed; writes, providers, destructive operations and full-parity runtime/product certification remain separate gates |
| Free/Pro Package Boundary V1 | **PASS — physical distribution boundary accepted** | No certified compatibility pair, deployment or release claim |
| Edition Metadata + Local Entitlement Domain V1 | **PASS — provider-neutral local commercial-runtime model accepted** | No live license/billing/provider service, universal future premium-operation enforcement, ADR-0010 certification, multisite allocation, deployment or release claim |
| Modules Commercial Inventory V1 | **PASS — bounded read-only commercial/runtime diagnostics accepted** | No activation controls, secrets, remote verification/provider execution, ADR-0010 compatibility certification, lifecycle promotion, deployment or release claim |
| P-006 Waves 1A–1M | **45 PASS + 1 INCONCLUSIVE across 46 explicitly executed fixtures / NOT P-006 CERTIFIED** | 144 documented / 46 executed / 45 PASS / 0 FAIL / 1 INCONCLUSIVE; FP-58 manual replacement order PASS; FP-33 STOP-REVIEW; no certified pair/runtime; no interrupted-partial/updater/TUF/rollback/migration certification; ADR-0010 Proposed; FP-21/22/24 NOT EXECUTED |

`config/product/atomic-option-contract-progress.json` remains the authority for full-parity lifecycle flags. A bounded gate PASS or accepted read-only/commercial infrastructure tranche must never be reported as machine `RUNTIME_CERTIFIED` or `PRODUCT_PARITY_CERTIFIED` unless that machine state is explicitly promoted consistently with the canonical option-contract instance.

## Multi-agent development

WPEssential uses one Supervisor plus as many conflict-safe Workers as the dependency graph allows.

The authoritative queue is `config/coordination/agent-work-queue.json`.

### Supervisor

Start WPEssential Supervisor in AUTO mode.

Read `AUTO-AGENT.md` completely. Read compact `.ai/state` first, refresh exact current main, solve/continue accepted OPEN Issues first, then inspect/fix/review/merge eligible OPEN PRs/MRs, then active deterministic claims, coordination queue and Runner Benchmark before new work. New development must not bypass an accepted actionable Issue or PR/MR. FAST AI-Native mode is default: combine audit + Issue + implementation + focused tests + README/shared truth + PR open into one meaningful feature milestone when safe; use the next milestone for one consolidated CI/review refresh + required fixes + expected-head merge + terminal verification. Separate contract PRs are for high-risk boundaries only; separate post-merge reconciliation is exceptional, not default. Never tight-poll CI. Preserve exact allowlists, CI/architecture/security gates and expected-head merge protection.

### Workers

Start WPEssential Worker in AUTO mode.

Read `AUTO-AGENT.md` completely. Read compact `.ai/state` first, refresh exact current main, inspect/continue OPEN Issues first and OPEN PRs/MRs second, then inspect the coordination queue and Runner Benchmark only after those gates are clear. Workers must not duplicate accepted work or edit Supervisor-owned shared truth, must not tight-poll CI, and must report README reconciliation as an Integration Requirement only when the delivery-truth trigger applies.

RC1 implementation Lanes A/B/C are integrated and remain non-GA. Bounded P-006 Waves 1A–1M remain terminal at **46 executed / 45 PASS / 0 FAIL / 1 INCONCLUSIVE**. Queue v76 records the #1055 FP-49…52 applicability-review closeout and exposes **no Supervisor-claimable P-006 execution slot**. FP-49/51/52 are dependency-ready for separately authorized future runtime evidence; FP-50 requires a non-runtime expectation decision first. No FP-49…52 fixture has executed. #947 remains independent-review-only. ADR-0010 remains Proposed and permanent P-001/CF remains uncertified. Security issue #858 remains open for broader required-CI policy reconciliation.

## What WPEssential is

WPEssential is designed as one governed platform rather than a collection of unrelated mini-frameworks. Business modules compose shared contracts for:

- canonical data and semantic ownership;
- definitions and compiled WordPress registrations;
- capability and Policy authorization;
- Abilities and typed events;
- scoped persistence and migrations;
- jobs and external integrations;
- audit and diagnostics;
- WordPress bridges, AJAX, nonce and runtime security;
- Multisite isolation;
- AI/MCP-safe invocation boundaries.

Core rule: every business semantic has one canonical owner. UI, REST, Workflow, Cron, CLI and AI are invocation channels and cannot create private duplicate engines or bypass the canonical owner Policy/Ability/storage path.

## Engineering contract

Production implementation must preserve:

- namespace `WPEssential`;
- canonical PSR-4 source root `frameworks/`;
- global functions `wpessential_*`;
- constants `WPE_*`;
- exact custom filters `wpessential/apply_*`;
- custom actions `wpessential/hook_*`;
- one typed allowlisted AJAX gateway;
- centralized nonce operation handling;
- compile-on-write runtime registrations;
- bounded/redacted Runtime Observatory diagnostics;
- direct-access `ABSPATH` guards on shipped PHP source.

Filters and actions both use the `wpessential` spelling (ADR-0237).

See `CONTRIBUTING.md` for contribution and WordPress.org release rules. The mandatory WordPress.org/Plugin Check policy is `docs/QUALITY/WORDPRESS-ORG-PLUGIN-CHECK-COMPLIANCE.md`. `readme.txt` is the WordPress.org-facing plugin documentation draft for the current development line.

## Current foundation evidence

RC1 core stabilization evidence now includes:

- `docs/IMPLEMENTATION/RC1-7-DAY-SPRINT-V1.md` — bounded sprint scope, lane ownership and verification model;
- Issue #1017 / merged PR #1021 — CPT runtime + packaged editor regression hardening with Taxonomy regression guard;
- Issue #1019 / merged PR #1022 — Admin Columns stale-View revision precondition before Query/Fields-owned mutation delegation;
- Issue #1018 / merged PR #1023 — Relations active WordPress user/site/network context binding before endpoint mutation authorization;
- Issue #1016 / merged PR #1024 / `0adcc769947bde9fe4392b506280847902792f1e` — serialized Supervisor closeout, exact-head FULL evidence and RC/non-GA truth reconciliation completed.

Commercial Free/Pro evidence now includes:

- `docs/DECISIONS/ADR-0001-free-pro-distribution.md`
- `docs/DECISIONS/ADR-0007-license-expiry-runtime.md`
- `docs/DECISIONS/ADR-0010-free-pro-compatibility.md` — remains Proposed; bounded P-006 evidence through PR #1039, the non-runtime Issue #1040 / PR #1042 readiness review and the prerequisite-only Issue #1043 / PR #1045 manual overwrite harness do not accept ADR-0010, certify a Free/Pro pair/runtime, or certify FP-58, interrupted replacement, updater/TUF, rollback or migration semantics
- `docs/COMMERCIAL-DISTRIBUTION.md`
- `docs/COMMERCIAL-POSITIONING-AND-PACKAGING.md`
- `docs/PRODUCT/FREE-PRO-ENTITLEMENT-MATRIX-V1.md`
- `docs/IMPLEMENTATION/EDITION-ENTITLEMENT-DOMAIN-V1.md`
- Issue #904 / merged PR #905 — physical Free/Pro Package Boundary Gate V1
- Issue #908 / merged PR #909 — Canonical Edition Metadata + Local Entitlement Domain V1
- Issue #912 / merged PR #913 — read-only Modules Commercial Inventory V1
- Issue #945 / merged PR #946 — P-006 Wave 1A static artifact evidence, five fixtures PASS
- Issue #948 / merged PR #951 — P-006 Wave 1B bounded local compatibility evidence, three fixtures PASS
- Issue #962 / merged PR #965 — P-006 Wave 1C real WordPress Free-only baseline, FP-13/14 PASS
- Issue #972 / merged PR #975 — P-006 Wave 1D real WordPress compatible Free+Pro baseline, FP-15/16 PASS
- Issue #983 / merged PR #986 — P-006 Wave 1E real WordPress inactive-Pro/dependency-state baseline, FP-17/18 PASS
- Issue #995 / merged PR #997 — P-006 Wave 1F real WordPress marketing-version mismatch baseline, FP-19/20 PASS with NON-RELEASE / TEST-ONLY Free variants
- Issue #1007 / merged PR #1008 — P-006 Wave 1G real WordPress mismatch-context evidence, FP-23/25/26/27/28 PASS with exact reused TEST-ONLY mismatch candidates
- Issue #1014 / PR #1028 — P-006 Wave 1H static/harness evidence, FP-29/30/31/40/41/42 PASS and FP-33 INCONCLUSIVE/STOP-REVIEW; no runtime/certification promotion

Dynamic Listings final bounded closure: `docs/IMPLEMENTATION/DYNAMIC-LISTINGS-GATE-E-FINAL-CLOSURE-AUDIT-V3.md`.

Status Manager final bounded closure: `docs/IMPLEMENTATION/STATUS-MANAGER-FINAL-CLOSURE-AUDIT-V3.md`.

Custom Tables dependency evidence currently includes:

- `docs/IMPLEMENTATION/POST-STATUS-NEXT-GATE-AUDIT-V1.md`
- `docs/IMPLEMENTATION/CUSTOM-TABLES-POST-DEFINITION-AUDIT-V1.md`
- `docs/IMPLEMENTATION/CUSTOM-TABLES-POST-PLAN-AUDIT-V1.md`
- `docs/IMPLEMENTATION/CUSTOM-TABLES-POST-INTROSPECTION-AUDIT-V1.md`
- `docs/IMPLEMENTATION/CUSTOM-TABLES-POST-PROVIDER-AUDIT-V1.md`
- `docs/IMPLEMENTATION/CUSTOM-TABLES-POST-PREREQUISITE-AUDIT-V1.md`
- `docs/IMPLEMENTATION/CUSTOM-TABLES-POST-CONTRACT-WAVE-AUDIT-V1.md`
- `docs/IMPLEMENTATION/CUSTOM-TABLES-POST-COMPOSITION-WAVE-AUDIT-V1.md`
- `docs/IMPLEMENTATION/CUSTOM-TABLES-POST-HARDENING-WAVE-AUDIT-V1.md`
- `docs/IMPLEMENTATION/CUSTOM-TABLES-POST-ADAPTER-EXACT-MAIN-AUDIT-V1.md`
- `docs/IMPLEMENTATION/CUSTOM-TABLES-POST-RUNTIME-COMPOSITION-EXACT-MAIN-AUDIT-V1.md`
- `docs/IMPLEMENTATION/CUSTOM-TABLES-POST-TRUSTED-RUNTIME-EVIDENCE-EXACT-MAIN-AUDIT-V1.md`

CPT, Taxonomy and Dashboard Widgets planning/runtime evidence currently includes:

- `docs/PRODUCT/CPT-BUILDER-OPTIONS-BANK-AUDIT-CLOSURE-V1.md`
- `config/product/option-contracts/cpt.json`
- `docs/PRODUCT/CPT-BUILDER-UX-CONTRACT-V1.md`
- `docs/IMPLEMENTATION/CPT-BUILDER-RUNTIME-GAP-MATRIX-V1.md`
- `config/product/option-contracts/taxonomy.json`
- `docs/UI/TAXONOMY-BUILDER-UX-CONTRACT-V1.md`
- `docs/IMPLEMENTATION/TAXONOMY-BUILDER-RUNTIME-GAP-MATRIX-V1.md`
- `docs/IMPLEMENTATION/TAXONOMY-BUILDER-POST-OBJECT-DISCOVERY-RESIDUAL-AUDIT-V1.md`
- `docs/IMPLEMENTATION/TAXONOMY-CAPABILITY-ROLE-IMPACT-DEPENDENCY-AUDIT-V1.md`
- `docs/IMPLEMENTATION/TAXONOMY-ROLE-IMPACT-CONSUMER-V1.md`
- `docs/IMPLEMENTATION/ROLES-CAPABILITIES-READ-SEAM-RUNTIME-V1.md`
- `docs/IMPLEMENTATION/TAXONOMY-EXACT-MAIN-RUNTIME-CERTIFICATION-AUDIT-V1.md`
- `docs/IMPLEMENTATION/TAXONOMY-FINAL-ADMIN-UX-CLOSURE-V1.md`
- `docs/IMPLEMENTATION/TAXONOMY-EXACT-MAIN-RUNTIME-CERTIFICATION-AUDIT-V2.md`
- `config/product/option-contracts/dashboard-widgets.json`
- `docs/UI/DASHBOARD-WIDGETS-UX-CONTRACT-V1.md`
- `docs/IMPLEMENTATION/DASHBOARD-WIDGETS-RUNTIME-GAP-MATRIX-V1.md`

Surfaces 11–21 bounded read-only evidence is promoted through Runtime Foundation V1 Issues #844–#854 / PRs #859–#869, Supervisor closeout #870 / PR #871, read-only Module/Ability Issues #873–#883 / PRs #886–#896, original central activation #897 / PR #898, physical Pro-package contribution boundary #904 / PR #905, canonical Pro edition/entitlement activation policy #908 / PR #909, and shared read-only Modules commercial/runtime inventory #912 / PR #913. Each surface remains fail-closed and read-only over the canonical Definition Repository; full-parity runtime/product certification and side-effect authority remain unpromoted.

Surfaces 22–28 planning/readiness evidence is promoted through Issues #588–#594 / PRs #601–#607. Each surface has one `docs/PRODUCT/*-BANK-ENTRY-READINESS-V1.md`, one `docs/UI/*-UX-CONTRACT-V1.md`, and one `docs/IMPLEMENTATION/*-RUNTIME-GAP-MATRIX-V1.md`. Surface 23 has a reviewed 65-record Bank and accepted Atomic Option Contract/UX under Issue #1465 / PR #1465; Surfaces 24–27 Banks remain `UNSEEDED / 0`. Surface 22 has a reviewed 46-record Bank and accepted Atomic Option Contract/UX; Surface 28 has a reviewed 232-record Bank and accepted Atomic Option Contract/UX lifecycle. None of these planning records authorize runtime implementation.

Hosted CI provides architecture, PHP quality, WordPress/PHP/database compatibility and deterministic distributable-package evidence on applicable exact heads. WordPress.org release readiness remains a separate gate.

## Canonical planning maps

- `docs/ARCHITECTURE/CANONICAL-56-SURFACE-OWNERSHIP-REGISTRY.md`
- `docs/ARCHITECTURE/CROSS-MODULE-OPTION-OWNERSHIP-AND-NO-BYPASS-CONTRACT.md`
- `docs/MODULES/CANONICAL-OPTION-OWNERSHIP-INDEX-56-SURFACES.md`
- `docs/UI/ADMIN-INFORMATION-ARCHITECTURE-V2-56-SURFACES.md`
- `docs/SOLUTIONS/SYSTEM-PATTERN-TO-CANONICAL-SURFACE-MAP.md`
- `docs/ARCHITECTURE/CANONICAL-56-SURFACE-DEPENDENCY-RELATION-MATRIX.md`
- `docs/ARCHITECTURE/PER-SURFACE-CAPABILITY-ABILITY-EVENT-REGISTRY-32-56.md`
- `docs/ARCHITECTURE/DATA-OWNERSHIP-LIFECYCLE-REGISTRY-32-56.md`
- `docs/QUALITY/POST-P0-MODULE-OPTION-UI-SYSTEM-INTEGRITY-AUDIT.md`

Repository evidence and accepted ADRs override stale conversational summaries.
