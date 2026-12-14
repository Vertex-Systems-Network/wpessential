Warning: truncated output (original token count: 11033)
Total output lines: 309

# WPEssential

## Current AI-Native Development Progress

- **Main anchor:** `5f7e0a55d805c22be3689de2e76b01904edce0fc` (2026-12-14).
- **Custom Code requirements:** [Owner requirements V1](docs/IMPLEMENTATION/CUSTOM-CODE-OWNER-REQUIREMENTS-V1.md); implementation stages and current status are tracked in the linked AI-Native plan and issue #1659.
- **Active work:** Issue [#1659 — Custom Code Free](https://github.com/Vertex-Systems-Network/wpessential/issues/1659); storage contract #1693, schema #1695, DDL #1696, scoped repository #1697, import preflight #1698 and requirements #1699 are merged.
- **Milestone:** CC-A and the four-table CC-B storage foundation are merged. This branch implements a bounded, nonce-protected legacy copy/import and verification service; shared CPT list/New/Edit reuse, import progress UI, verified runtime cutover/rollback, targeting/runtime expansion, tags, language capability matrix and curated library remain future gates.
- **State:** Import is an explicit admin AJAX operation requiring `unfiltered_html`; it copies in batches, retains the original row payload, locks PHP/unknown rows inactive, and binds batches to a source digest. The legacy option remains the only authoring/rendering source. No production-data import, runtime cutover or new execution is claimed.
- **Latest evidence:** PR [#1700](https://github.com/Vertex-Systems-Network/wpessential/pull/1700) is open. On the latest hosted run, PHPCS and PHPStan passed; PHPUnit exposed two fixture failures because test IDs contained hyphens outside the repository ID contract. Fixtures now use valid IDs; a fresh exact-head workflow run is pending. PHP/Composer are unavailable locally.
- **Next gate:** Publish the corrected valid-ID fixtures and pass hosted PHP Quality/PHPUnit, WordPress persistence/security, package, architecture and governance checks on the current PR head; merge only the expected green head. Keep user-facing import progress UI and cutover/rollback separate.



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

**2026-12-04 — CPT/Taxonomy usability refinement and incremental changelog:** Reconcile #1683 with accepted adaptive labels #1680 without overwriting the canonical label policy, frontend explicit/default states or regression tests. #1683 earlier TypeScript TS2322 was corrected in a52319f; #1681 latest 6679478 fixes module PHPCS, blocked preview feedback and editor audit readiness, awaiting CI. No production mutation.  Owner follow-up sidebar screenshot: classify editor controls by purpose rather than append order. Publishing first; separate editor preferences, navigation/timeline, activity/history and export cards; original actions retained, save primary, dates/author readable, no duplicate lock help. Paired DOM tests and incremental changelog updated. PR #1683 exact-head acceptance pending.  Owner screenshots / issue #1682 / PR #1683: shared CPT/Taxonomy UI refinement staged in 7e288eb and 6dc3e1d. Independent content/settings/navigation grid cards, sticky vertical sections and Wizard timeline, validation focus/scroll/dismiss and flat disclosure, viewport-anchored help arrow, field-specific descriptions, highlighted revision setting changes, existing canonical form and policies preserved. Mandatory incremental changelog rule in AGENTS.md and changelog/README.md plus CI synchronize gate; no released entries rewritten. Changelog 1/7 initially passed; exact-head remaining browser/runtime/architecture CI needed; audit all descriptions and responsive visual geometry. No production changes. #1680/1681 remain open; #1681 0ec295c repairs 20 PHPCS array errors…6033 tokens truncated…T.md` completely. Read compact `.ai/state` first, refresh exact current main, inspect/continue OPEN Issues first and OPEN PRs/MRs second, then inspect the coordination queue and Runner Benchmark only after those gates are clear. Workers must not duplicate accepted work or edit Supervisor-owned shared truth, must not tight-poll CI, and must report README reconciliation as an Integration Requirement only when the delivery-truth trigger applies.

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
