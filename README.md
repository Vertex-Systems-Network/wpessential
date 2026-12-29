# WPEssential

## Current AI-Native Development Progress

- **Integrated baseline** Free #1759 and Pro #49 share the editor workspaces and listing toolkit.
- **Paired work** Free #1760 and Pro #50 cover admin option review, review proposals, builder screens and accessibility. The 650 historical IDs are an audit denominator. They do not measure implementation coverage.
- **Compatibility** Update both editions for the new screens. Each builder requires an active module, a registered page and sufficient capability.
- **Site Kit accessibility** Enable skip navigation, visible focus, reduced motion, link underlining and contrast independently. The WordPress audit compares the whole demo page with preferences off and on and records screenshots and WCAG findings.
- **Pending evidence** See [integration notes](docs/IMPLEMENTATION/ADMIN-PAIR-1760.md) for release boundaries and P-006.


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

## Admin option review

See [the option inventory](docs/IMPLEMENTATION/CPT-OPTION-RECHECK.md) for historical identifiers, current review points and verification boundaries.
