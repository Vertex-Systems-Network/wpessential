# 2026-12-04 — Editor sections moved into main-column options layout

Preserved Basic as the first main-column section and kept the right Editor settings rail unchanged. Moved only the Editor sections card into Other Options, beside the selected options panel, with sticky navigation on desktop. Added CPT/Taxonomy browser assertions and incremental changelog. Earlier #1684 head `33b07b8` passed PHP, CPT, Taxonomy, WordPress E2E and browser checks; Architecture/CI Complete failed only because LAST-CHECKPOINT.md exceeded the 16 KiB compact-state limit. Compressed stale history; fresh exact-head RB-0154 required.

## PR publication and CI repair

Published the layout fix to #1684. An initial connector transfer truncated README and runner benchmark blobs; detected via remote-tree/CI evidence, restored both complete blobs, and verified the remote tree matches the reviewed local tree. Fresh head `4ffcf683` Governance passed; Changelog failed because the README-restore commit lacked a PR-owned entry update. Added this incremental changelog follow-up; new exact-head CI is required.

# 2026-11-29 — WP11 page/post content width complete; documentation closeout active

# 2026-11-29 — WP15 Site Tools Kit UI refinements in progress

- Owner P5-M15 findings 1–11 are recorded in `docs/IMPLEMENTATION/SITE-TOOLS-KIT-UI-REFINEMENT-PLAN-V1.md` and reconciled with the ADR-0239 roadmap, queue slot and runner RB-0142. WP15 source is isolated on `implementation/adr-0239-wp15-sitekit-ui-refinement`, based on main `c7220abf`; WP14 #1627 / RB-0141 remains pending and separate.
- Shared controls now include custom viewport records, media-library icon selection, responsive badges, adaptive menu placement, expanded unit choices, in-flow typography controls, Light/Dark custom colour row switching, responsive form/image settings and clear snippet removal. Schema/compiler/editor alignment is in progress, including custom breakpoint CSS and legacy `base` mapping.
- Local syntax/JSON/YAML checks pass for the available JS and coordination artifacts. `npm run typecheck` cannot run because `tsc6`/node_modules are absent; PHP/wp-env checks cannot run because PHP, Composer and Docker are absent. RB-0142 is pending exact-head CI and browser acceptance; the available GitHub connector is read-only for workflow execution and local PHP/TypeScript toolchains are absent, so WP15 is not yet complete. WP14 is pending by owner instruction; Issue #1627 and RB-0141 remain preserved references for later resumption.

- WP11 issue #1623 shipped in PR #1624, merged as `69c2fd22438161f16faf9b05defb1274d7ed2b7a`. Exact source head `45f56ea76ae8151a6b0a1e3669db42db402765df` passed Governance 46265932759, PHP Quality 46265932706, Platform Compatibility Matrix 46265932700 (all three matrix cells), Architecture Guards 46265932704, Distributable Package 46265932640, Browser E2E Accessibility 46265932684, WordPress E2E Audit 46265932753 (54/54), and CI Complete 46265932663.
- Standard Posts and Pages now offer Default (Kit) or Custom content width. Protected REST metadata validates custom value/unit; editor canvas and frontend consume the override, and reset returns to Kit/theme inheritance. Invalid values/units are rejected.
- WP11 docs reconciliation issue #1625 is active on `docs/wp11-closeout-reconciliation`. Next planned implementation is WP14 accessibility controls. No production import, release, or P-006 evidence promotion.

# 2026-11-29 — WP12 editor/theme parity complete; documentation closeout active

- WP12 Free issue #1617 completed through PR #1618 and PR #1619. The first exact source head `085149c65901b991a1fce6e41237314b85e1f1d6` passed 4/4 required workflows, including WordPress E2E Audit `46255598465` (53/53) and Browser E2E Accessibility `46255598433`; merged as `ddd01b92e17c07731882436d828b10ed88d51498`.
- Actual theme pattern parity was then added. At exact source head `4010ec20468a6f32c8aad8dcdf669be7c55e557f`, all 4/4 required workflows passed, including WordPress E2E Audit `46257745901` (53/53) and Browser E2E Accessibility `46257745902`; merged as `47f612875f05d77567b7efdc32f488d0b48569b6`. Frontend viewport is matched to the editor iframe before computed-style comparison.
- Companion theme issue #136 closed without changes after confirming theme editor styles and theme.json/user-layer paths satisfy the audited parity behavior.
- WP12 documentation closeout #1620 merged as PR #1622; issue #1621 was closed as a duplicate. WP11 content-width implementation is now complete; docs closeout #1625 is active. Next sequence: WP14 accessibility controls. No release, production import or P-006 evidence promotion.

# 2026-11-29 — WP10 Kit inheritance implementation started

- WP13 PR #1611 and closeout PR #1613 are merged; observed Free main is `7c8765f6cfd2b14d001bbdae27edf62eb3193d26`. Active Free Issue #1612 / PR #1614 and companion theme Issue #132 / PR #133.
- Paired theme source audit found 1,075 exact schema-default presentation attrs in Essential Gutenberg demo JSON only. Removed `layout:flex` and `contentWidth:boxed`; retained responsive layout, content, classes and overrides. Theme PR #133 / issue #132 merged as `d1f9f08c`; theme CI 46251602085 passed. No persisted migration.
- Post-merge source inspection found duplicate commas in retained block attrs, making some Gutenberg comment JSON invalid. Created theme repair #134 / PR #135, regenerated the payload with valid separators, and confirmed JSON-parseable block comment count did not decrease/increase unexpectedly (62 placeholder-bearing comments remain as before). Repair CI passed and PR #135 merged as e30e215d7de52f9930af6e573267ca842556fec6. Free actual-demo test/workflow pin targets corrected theme merge `e30e215d7de52f9930af6e573267ca842556fec6`.
- Free Site Tools Kit `btn_padding` now compiles to responsive `--wpe-btn-padding`; WPE custom buttons consume it with existing fallback. Added compiler, actual paired-demo WordPress parsing/projection and computed frontend/fallback assertions. WP E2E now pins the merged theme commit.
- Local syntax/format/JSON/YAML and demo-serialization checks passed. PHP is not installed in the workspace; RB-0138 exact-head gates passed 8/8 on `7b9622b266369852cd1e5c74fa9d736dd256b0b3` (WordPress E2E `46253279607`, packaged accessibility `46253279572`, Governance, Architecture, PHP Quality, Compatibility, package and CI Complete). Free PR #1614 merged as `3eb3db938a2024d27ca0ba74550f29f840eb5d6e`; issues #1612 and #134 closed. WP10 bounded acceptance is complete; docs closeout #1615 reconciles terminal state.

# 2026-11-27 — WP8 shared Customizer and theme palette companion

- WP8 #1602 / #1603 shared scalar, responsive and composite controls use native changesets and the canonical option. `27fa040f` PHPStan rejected inherited constructor arguments (PHP Quality and Architecture); `ba54a806` corrects the constructor. `5323b3be` adds capability/nonce-gated palette-only ownership transfer, keeps legacy values and existing canonical conflicts, and retains reset ownership. Theme companion hi-wpessential #129 (`0ccd33cd`, issue #128) consumes the owned-key contract, suppressing only owned palette controls/legacy compiler values and preserving standalone behavior. Actual combined browser, preview, save/reset and paired CI evidence pending; non-palette legacy formats remain unresolved.
- No production migration, no release. Resume RB-0134; both draft PRs require exact-head and paired evidence before integration.

# 2026-11-27 — Bounded WP7 integrated / WP8 active

- Free #1600 exact head 8a3ea579 passed 8/8 workflows, 10/10 checks, WordPress E2E 45993977471 46/46; zero behind and no review blockers. Merged ab80f77de428f95a530ddc6cc3ec7356179786a3; #1599 closed. PHP #1601 planning-only, no PHP runtime.
- WP8 #1602 / #1603 first source 79a5bae7: schema-derived scalar settings on canonical option paths, sanitizer and save lifecycle. Responsive/composite shared controls, theme legacy reconciliation and real browser acceptance remain. No release or P-006 promotion. Resume RB-0134.

# 2026-11-27 — WP7 bounded browser-language acceptance / PHP follow-up

- Free #1600 `dfbf6d9c` passed 8/8 workflows (WordPress E2E 45992599478). `2163bb82` adds browser regression for scoped output, priority, Safe Mode, admin/login and opaque-row preservation. Fresh exact-head CI required.
- #1601 tracks the separately gated PHP developer-code architecture; no runtime authorization. Bounded browser-language WP7 can integrate after acceptance; WP8 independent of PHP. No production release or product certification.

# 2026-11-27 — ADR-0239 WP6 integrated / WP7 active

- WP6 Free #1598 exact candidate 8340b00c: 8/8 workflows and WordPress E2E 45954508648 44/44 PASS; merged e93386c2f663cdd0cd1027a8513949ad39fe1ba9. #1597 closed. Actual frontend global styling, responsive button scale, local palette override, applied shadow, named shadow admin lifecycle and Elementor registered picker verified. Raw local HEX, full shared React and complete editor/theme parity remain WP9/WP12; no new release or product certification.
- WP7 #1599 / draft #1600 first commit 7e259e39 adds conditions, priority, protected rows and disabled new snippets. First PHP Quality/Architecture failed on one PHPDoc blank-line error; 21e66481 corrects it and adds scoped body/content/admin/login hooks and KSES-filtered HTML. Legacy CSS remains an enqueued stylesheet; admin/login require all-pages conditions and privileged writes. Exact-head CI and browser acceptance pending. SCSS-lite, richer manager, PHP Pro-only boundary and runtime acceptance remain. Free must not execute PHP.
- Resume RB-0133 and keep unrelated formal P-006 and UI lanes separate.

# 2026-11-27 — ADR-0239 WP5 integrated / WP6 first slice

- Free #1596 exact candidate 60a79623: 8/8 workflows, 10/10 checks, 42/42 wp-env E2E (45945992115). Paired Pro validation #36 pinned that candidate; 49/49 E2E (45948684490), Pro CI passed. Pro #34 merged b8ff3ce0, theme #127 merged 32b75373, Free #1596 merged d44f69672c525468282dd54c28f7a05905d5369a. Temporary Pro #36 closed without merge; WP5 #1595 closed.
- WP5 scope: named light/dark colours and responsive typography, block render references and actual Elementor admin control metadata, entitlement gate; bounded Elementor native mapping and retention of deleted managed globals remain documented limitations. Full React dropdown, editor/frontend/theme parity stay WP9/WP12. No release or formal P-006 certification.
- WP6 #1597 / draft #1598 from merged Free main: first image/link source slice 6646ffaf (responsive radius/caption, border, object fit, link states/underline style and unit tests). Remaining forms, buttons, background, named shadows and integration acceptance pending. Fresh exact-head CI required. Resume RB-0132.

# 2026-11-26 — WP5 shared kit integration / cross-repo dependency

- Combined Free candidate 6061e808: seven workflows PASS; WP E2E 45871191904 passed 41/41 including named colour lifecycle and actual light/dark rendering. CI Complete 45871191897 failed solely on GitHub API i/o timeout; rerun requested. These are historical checks, not evidence for new heads.
- 72dbd944 adds global palette and typography references to dynamic kit elements registered from element.json (52 Free, 17 Pro), using the common Groups renderer and Elementor controls. f6722b53 makes Elementor kit mutation fail closed without premium opt-in, enabled module and edit_theme_options.
- Dependencies: Pro #34 (e153228f) contributes entitlement-gated opt-in; theme #127 (6da0a4f7) delegates to the new plugin API and preserves standalone user globals. Stage companion PRs before Free #1596; no independent production deployment. Exact-head CI and paired runtime evidence remain required. WP9 still owns full shared inspector/React dropdown parity.
- Resume Free #1595 / #1596, Pro #33 / #34, theme #126 / #127. Do not mark WP5 complete yet.

# 2026-11-26 — ADR-0239 WP5 combined candidate

- WP0 #1594 merged after 3/3 exact-head checks; Free main 644ecee4c0c480c61a7975ab34fd3dd84ae42522. WP5 #1596 synchronized with that main at 34601eb6. Previous WP5 head 810749f3 passed 8/8; intermediate b1f4dffd PHPCS failed on seven formatting errors, corrected at 34601eb6.
- WP5 source 9027b26e: named colour and responsive typography tokens, shared references, typography inheritance/local overrides, native paragraph/heading styles, non-destructive Elementor global merge and bounded typography mapping; explicit light CSS variables, dark overrides and lifecycle/frontend browser assertions. Fresh exact-head checks required.
- Outstanding: browser evidence, live Gutenberg/Elementor consumer parity, Free/Pro premium sync boundary; Elementor removed managed entries retained to protect existing references. Do not certify full WP5 or advance to WP6 before remaining acceptance is resolved or explicitly scoped.
- Resume #1595 / draft #1596, RB-0131. Preserve separate UI and formal P-006 lanes. No production release or new product parity claim.

# 2026-11-26 — ADR-0239 WP0 reconciliation / WP5 handoff

- Observed Free main 5ebd02572a04bc9001192ac42870b731f9c48e52; Pro main a77aca5f9e8f2d9c541cccf96a3ab8d4db63e2c9. Free #1589–#1592 and Pro #31 merged. Free PHP Quality 45861383685 and Platform Compatibility 45861383756 PASS; Pro CI 45867583179, Lifecycle 45867583205 and Platform Compatibility 45867582959 PASS. Pro E2E 45858236138 attempt 2: 47/47 PASS on the PR head (not a new main run).
- WP1 migration complete at the Free/Pro packaging boundary; stable runtime module ID `site-kit` and option keys retained. Elementor sync currently registers in Free; premium-extension boundary still needs explicit reconciliation, not an assumed completed gate.
- WP2–WP4 kit-level implementations merged; remaining React/block consumers deferred to WP9. WP5 next: custom global light/dark colour and typography registry, sanitization, CSS variables, theme.json and consumer integration.
- Issue #1593 owns the reconciliation candidate. WP5 source changes belong in a separate scoped PR after reconciliation. Preserve unrelated UI issues #1495/#1497/#1498/#1499, draft #1490, and formal P-006 #1102/#1425/#1426; no new formal certification or production release claim.
- Runner RB-0130 captures observed cross-repo integration evidence; RB-0131 captures the WP5 merge gate (not yet executed).

## Rolling journal archive

Previous journal preserved verbatim in `docs/CHECKPOINT-ARCHIVE/EXECUTION-JOURNAL-2026-11-26-pre-adr-0239.md`. Continue recording newest meaningful state transitions first; keep this file under 32 KiB.


## 2026-11-29 — WP13 scope frozen and implementation started

Issue #1610 scopes inserter examples to enabled Free Kit blocks registered from `element.json`, plus a 360px viewport width on the language-switcher pattern. Queue slot `adr-0239-wp13-inserter-previews-v1` is active; runner RB-0136 records the immediate exact-head merge gate. Implementation is on `implementation/adr-0239-wp13-inserter-previews` from main `dde50fd2`.


## 2026-11-29 — WP13 merged; closeout/next issue recorded

WP13 Issue #1610 / PR #1611 merged as `11456b5f`; final source `cd877606` passed exact-head 8/8, WP E2E 50/50, PHP quality, architecture, compatibility, package, browser accessibility, governance, and CI Complete. RB-0136 terminal PASS. Created next work issue #1612 for WP10. Docs reconciliation is PR #1613 / RB-0137; after it merges, start WP10 from current main.


## 2026-11-29 — WP15 responsive compatibility review continued

WP15 source now connects custom viewport definitions and Media Library icon IDs through Site Kit sanitation, canonical breakpoint sorting, responsive compilation, Customizer controls, and the Gutenberg inspector. Site Kit and block-editor menus show per-breakpoint and aggregate customized-value badges; Gutenberg counts compare against each control's defaults. The inspector also reads legacy `desktop` values when the shared selector is on `base`. Custom `min-width` breakpoints now cascade from smaller to larger thresholds, matching the shared picker and Layout list. `git diff --check`, `node --check kit/editor/editor.js`, TypeScript 5.9 syntax transpilation, and focused JSON parsing pass. Project TypeScript 6 typecheck, PHP, browser runtime, and exact-head RB-0142 execution are unavailable in this workspace; WP15 remains ACTIVE and WP14 #1627 / RB-0141 remains PENDING.


## 2026-12-03 — T04 terminal acceptance

PR #1668 exact head 6be53e86b73dea1f2ef36644d04ac35b94f25142 passed all 9 required workflows: Governance 47114275333, PHP Quality 47114275403, Architecture 47114275500, Platform Compatibility 47114275495, Changelog 47114275340, Package 47114275388, Browser E2E 47114275374, WordPress E2E 47114275494 (57/57), CI Complete 47114275429. Merged as d592e3b45ac734105c409fa5f3bc2f5d0e35cdc8; issue #1656 closed. WP14 #1627 remains owner-deferred.


# 2026-12-04 — T08 typed CPT support arguments staged

- PR #1684 layout correction merged as `18e69046c00e13c4467949a979aec60b922ecb34` after exact head `6b24045e4e8baea7fce3f38cb88bb837e31f9cbb` passed 11/11 required workflows, including WordPress E2E Audit and CI Complete after retries. RB-0154 PASS.
- T08 #1495 typed support feature arguments are staged separately: trusted plugin-registered schemas, allowlisted built-in support keys, strict boolean/integer/bounded-string/enum values, UI and projector/export assertions. No free-form maps, executable values or storage migration. RB-0155 immediate exact-head merge gate; candidate PR pending push.


# 2026-12-04 — PR #1685 opened; initial changelog gate repaired

- Draft PR #1685 head `d7b202c87964997eae33b8db19ad6c8056d76b3d` opened from main `18e69046c00e13c4467949a979aec60b922ecb34`. Initial CI started; Changelog 47233400359 failed because the new entry used a section heading instead of the required top-level `#` heading. Corrected the entry and updated queue/runner/README/state; fresh exact-head CI is required.


# 2026-12-04 — PR #1685 TypeScript build repair

- PR #1685 head `b566fe7068e67cda2be9b09e4a0d80a4541bd088` passed Changelog 47233750241 and Governance 47233750249. Browser E2E Accessibility 47233750070 failed in the admin build typecheck: parsed `CptBootstrap` omitted `supportArgumentSchemas`, and `collectCptEditorRequest` referenced an unpassed `bootstrap`. Fixed parser fallback and both request call sites. Local `npm run lint:package`, `npm run typecheck`, `npm run build:admin`, `npm run lint:js`, `node --check` and `git diff --check` pass. Commit and push this correction with changelog update; fresh exact-head CI required.


# 2026-12-04 — PR #1685 date picker CI diagnosis and owner UI follow-up

- Exact remote head `e02e6f5c32c3d02cb0ec633dc86516284f2912ee` completed with nine workflows passing. Browser E2E `47337046559` failed in `cpt-builder.spec.mjs` because the test left the fixed table Settings drawer open; the drawer intercepted the date-range button. CI Complete `47337046418` failed as aggregate. Repaired test by closing the drawer after enabling date filters.
- Implemented owner follow-up locally: `DD/MM/YYYY` date/range display while retaining ISO filter keys; standard field background and shorter widths; right-aligned editor back link with 20px back icon; Built-in label with WPEssential at the left of its toggle in both lists; Taxonomy bulk controls remain enabled; editor Reset to Default reloads the persisted entry; Editor preferences precedes Publishing; nested settings-rail scrollbar removed. Browser assertions updated for these behaviors.
- Exact published head `43470bc1141d92d5f326a9567baa42f032c0c049` passed the required local gate and 9/11 hosted workflows. Browser E2E `47364317482` found stale back-link selectors in CPT/Taxonomy specs and an ambiguous day-1 selector across the two visible months; CI Complete `47364317486` failed as aggregate. The focused test repair and state reconciliation are now in progress for a new exact-head run.
- Follow-up head `78d5957f4a08f82af123f749a3563c9c9f39cfc3` passed `composer gate:local`; Governance `47368825719` and Platform Compatibility `47368826025` passed. Changelog `47368825764` failed because every new PR commit must update its own changelog entry; seven remaining workflows were in progress at latest refresh. Added the required entry update to the next commit.
- Head `51578a0b001c0b5e04e5a4b8eecad29ce8800c6f` passed local gate and 9/11 hosted workflows, including WordPress E2E `47369763399`. Browser E2E `47369763365` failed one test after the first date click rerendered the calendar and the end-day locator did not find Feb 3; CI Complete `47369763702` failed as aggregate. Repair now reacquires the February grid after the start-date selection.
- Head `5c7dc3186f33566c21b72c9475418fa51b6acb42` passed the local gate and 9/11 hosted workflows, including WordPress E2E `47376804844`. Browser E2E `47376804714` still failed only the date-range test because the February month-container filter did not resolve the grid; CI Complete `47376804717` failed as aggregate. Simplified selection to the first visible day-number match across both calendar grids, in DOM order.
# 2026-12-04 — PR #1685 CPT editor layout continuation

- Confirmed head `f8472bc312a4a1db9a4c70a8d327c44287ab0da1`: 9/11 workflows passed; WordPress E2E passed, while Browser E2E and aggregate CI failed on the date-range end-day locator after calendar rerender. Replaced day-text matching with fresh month-grid positions.
- Implemented latest owner UI requests locally: tightened list heading and Built-in pill; neutral date icon with divider and tuned text widths; edit back link beside title; CPT fields in 50/50 rows; CPT tabs horizontal, renamed and without All; Behavior/Supports use native checkbox grids with three equal columns. Typecheck, JS/CSS lint, build and PHP syntax pass. Composer local gate and new exact-head CI pending.

# 2026-12-04 — PR #1685 Browser E2E follow-up

- Exact head `6f033edc4c846cb806aba6a3b837ff82591a9436` passed 10/11 workflows; WordPress E2E passed. Browser E2E failed four stale tests: role=switch assertions for the intentionally changed native checkboxes, sticky navigation expectation for the requested horizontal CPT tabs, and date selection by unstable calendar index. Added explicit ISO date keys to day buttons and updated the browser assertions to current UI; fresh CI is required. Workspace execution environment went offline before local gate rerun.

# 2026-12-05 — PR #1685 Browser E2E retry diagnosis

- Browser E2E attempt 3/job `145583531210` logs show Trackbacks and Public still used `role=switch`, the CPT workspace test clicked the removed “Editor supports” tab, and the date-range end-day cell was absent after the start-date rerender. A legacy-label failure was also exposed and fixed in the current test patch. The run was cancelled during retries before artifact upload, so there is no final browser summary. CI Complete `47414521212` remains failed as aggregate. Retry attempt 4/job `145596686988` started on old head `27d88f76c7ea4a3bf80e7e091d1ab1bb0506a4a4` and is superseded by this repair.
- Patched CPT role/tab selectors and made range selection reanchor the visible month before rebuilding; end-day visibility is asserted before click. Incremental changelog update is included. This is not a PASS claim; rerun local Node checks and publish a fresh exact head with full required CI.

# 2026-12-05 — PR #1685 date-range outside-click diagnosis

- Exact head `d764275a991b8678c34fd7e8520157d9db7371d7` passed hosted PHP Quality, CPT Runtime, Taxonomy Runtime, WordPress E2E, package, compatibility, architecture, changelog and governance. Browser E2E `47496001164` failed only the date-range picker test (47 passed); its artifact `15922918682` shows the summary updated to `01/02/2025 – …` while the popup had closed after the start-date click. The listener removed the clicked day from its DOM before testing `element.contains(target)`, so it misclassified that event as outside. CI Complete `47496001100` failed as aggregate.
- Changed the containment check to use the original `event.composedPath()` and retained the visible end-day assertion. Incremental changelog/state/README updated. Local Node checks and fresh exact-head CI remain to run.
# 2026-12-05 — PR #1685 CPT screenshot correction

- Reconciled latest exact head `b58622e4a2e46140b59d57edb67bbb5185275a80`: all 11 hosted workflows green; Browser E2E 48/48 and WordPress E2E 58/58. Existing PR #1685 remains draft.
- Implemented the new screenshot feedback locally in CPT field/help layout, tabs, Behavior switches, and Supports checkboxes. Updated changelog, README live progress, checkpoint, and browser assertions. Next: run focused checks, publish, and obtain fresh exact-head CI.

# 2026-12-05 — PR #1685 screenshot correction published

- Published source commit `66bd203c2f57c1981e061f7458c8e6d7763a8d29` on the existing draft #1685 branch. Browser E2E and ten other workflows started; Changelog passed. Local Node engine/typecheck/JS/CSS/package lint/build, browser-spec syntax and diff checks pass. Local browser E2E could not launch because the test-only Playwright and WordPress Playground packages are unavailable.
- Resume state, README, checkpoint, runner record and incremental changelog now record the published change and verification limits. Run the full exact-head matrix after this reconciliation commit.

# 2026-12-05 — PR #1685 Governance upload repair

- Governance workflow 47504300561 failed on head `75966b543053b253817b7d76fd17bf6701a0f3e8` at `git diff --check`: the remote `runner-benchmark.json` blob had binary trailing bytes although the local JSON is valid. The large-file upload response had been truncated during transfer.
- Repair by re-uploading the complete README and runner benchmark through bounded chunks, record the correction in the incremental changelog, and obtain fresh exact-head CI. Do not waive diff hygiene.

# 2026-12-05 — PR #1685 CPT navigation regression repair

- Browser E2E `47504696660` found 2 failures on the screenshot-follow-up commit: legacy selector specificity wrapped CPT tabs, and the globally removed heading violated Taxonomy workspace assertions. CI Complete `47504696706` failed as aggregate; the WordPress E2E run on that old head was still pending at observation.
- Applied the horizontal pill and nowrap styles in the high-specificity CPT nav rule; limited heading removal to CPT and restored the Taxonomy vertical tabs/heading. Local engine/typecheck/JS/CSS/package lint/build, both builder spec syntax checks, JSON parse and diff checks pass. Standalone browser dependencies and PHP/Composer are unavailable; publish and require fresh exact-head hosted CI.


# 2026-12-05 — PR #1685 sticky navigation and global admin frame

- Latest screenshots requested a sticky edge-to-edge CPT tab strip with previous/next angle arrows, first tab active with other sections hidden, Behavior descriptions below labels opposite their switches, corrected field alignment, and a consistent WPEssential page frame. Implemented scoped CPT tabs; Taxonomy keeps vertical All sections navigation and its heading. Applied 40px horizontal content gutters, full-bleed padded topbar and `#wpcontent` left padding reset to WPEssential admin screens.
- Behavior toggles are wrapped into equal-width label/help and switch columns. Browser assertions cover the first active tab, hidden options, arrows, switch-description pairing, sticky rail and shared frame. Local engine/typecheck/JS/CSS/package lint/build, both spec syntax checks, JSON parse and diff checks pass; hosted exact-head verification is pending.
# 2026-12-05 — PR #1685 taxonomy, key, and labels follow-up

- Implemented the latest screenshot requests: CPT Taxonomies now use plain native checkboxes in three columns with generated per-option help suppressed; new post type keys remain editable and auto-generate hyphenated WordPress-style slugs with numeric uniqueness suffixes against registered types and saved definitions.
- Completed CPT label coverage with `name` and `singular_name` (37 core keys total), Labels-tab Reset, per-field Reset/Generate actions, and no visible Generated status row. Existing custom post type key immutability after save remains enforced by the existing UI/server contract.
- `npm run typecheck`, `npm run lint:js`, `npm run lint:css`, `npm run build`, and `git diff --check` pass. PHP and browser E2E executables/dependencies are unavailable locally. Incremental changelog, README live progress and state checkpoint updated; publish then inspect exact-head workflows.
# 2026-12-08 — PR #1688 Taxonomy editor screenshot correction

- Restored the Add taxonomy header row with the Wizard control aligned at its right edge. The taxonomy workspace now consumes the same editor header pattern as CPT.
- Fixed Linked post types width and server-rendered default `post` selection; aligned taxonomy behavior fields across the workspace; converted Protection to a select alongside Status.
- Updated relevant Playwright assertions and replaced stale Find setting interactions with visibility-level and disclosure navigation.
- TypeScript, JS/CSS lint, admin build, E2E syntax and diff checks passed. PHP and Composer are unavailable locally. Hosted exact-head CI remains the release gate.
- After publication, test review confirmed the Advanced and Expert disclosures wrap their nested policy sections; aligned the updated browser assertions to open those outer sections.
- Prior browser accessibility findings also showed that workspace accordion titles lacked heading levels after their original headings were removed. Added level-three heading roles to the visible summaries and a browser assertion for that structure.
- Published the heading semantics correction on PR #1688 and reconciled the resume state; the exact-head hosted matrix is running.

# 2026-12-08 — PR #1688 shared CPT/Taxonomy editor frame

- User clarified Taxonomy New/Edit must use the existing CPT screen as a shared component. Added `BuilderEditorScreen` and routed both controllers through the same renderer for panel/form, title, visibility navigation, Basics title/grid, and closing frame; option fields, validation, and serialization remain specific to each module.
- Reused CPT's behavior row/toggle/description transformation for Taxonomy Visibility and generalized shared field styling to both forms. Added E2E assertions for the shared frame and behavior rows.
- `npm run build` passes. Local Playwright reached WordPress Playground but browser launch is blocked because the Chromium executable is absent; PHP/Composer are unavailable. Publish the current head and inspect exact-head hosted CI; PR stays draft.

- First hosted PHPCS run on shared-frame commit `3d5b9acbe92794301509786e692008a8d7403c5b` failed because it flagged two `BuilderEditorScreen` fixed-markup returns in the CPT controller as unescaped output. Added narrow PHPCS annotations and wrapped long shared-renderer expressions. Push the correction and require a fresh exact-head workflow run.

# 2026-12-08 — PR #1688 configuration-driven shared builder

- User clarified that a common shell is insufficient: both New/Edit screens must consume the same configurable CPT editor renderer, with module-specific field/options data. Reworked `BuilderEditorScreen` into `render(config)` that owns the frame, Basics grid, typed text/textarea/select/checkbox renderer, option fieldsets, publishing select, action buttons, and validation placement. CPT and Taxonomy now pass arrays for Basics fields, behavior/protection options, publishing choices and buttons; bespoke controls are supplied as render callbacks and retain their existing IDs/save contracts.
- Removed duplicated CPT and Taxonomy text/textarea helpers and added parity assertions for the shared frame in both browser specs. Admin build, E2E spec syntax and diff check pass; PHP/browser full execution relies on hosted CI.

- Hosted PHPCS on configuration-driven renderer head `371ec59f876501bd8f3a74cd950b7ea87b75eff2` rejected inline multi-key schema arrays and same-line callback bodies, along with one fixed taxonomy wrapper output. Reformatted schema data and callbacks and added a narrow escaping annotation. Push the style correction before further CI review.
