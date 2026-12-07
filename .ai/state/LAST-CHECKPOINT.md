# 2026-12-07 — Issue #1688 Taxonomy New/Edit UX in progress

- PR #1685 exact head `9b26932aaced4e998a632dcbf43a47592c3b39b2` passed all 11 hosted workflows and merged as `4b776a11dbbe9b68e4ec4c486942c3f0de958a36`; release main is `a25fee7d4ca46993cfe339ef7ee448e6172d5960`. Issue #1688 is active on `agent/taxonomy-new-edit-1688`; deterministic remote branch claim completed.
- Current edits remove Find setting, share CPT tier visibility, add the searchable multi-select after taxonomy key, place Wizard mode beside Add taxonomy, and convert Taxonomy/CPT descriptions to textareas with import/save support. Engine check, typecheck, JS/CSS/package lint, admin build, JSON validation, changed browser-spec syntax pass. PHP unavailable locally; local Browser E2E could not launch because Playwright Chromium download returned HTTP 403. PR #1688 opened at initial implementation head `a491eba86326dec26b0cdfa322d70bd28479e32a`; a follow-up records PR/state truth. Hosted CI must pass on the final branch head.

## CPT Wizard layout follow-up

- Pin the intro first and navigation to a sticky footer, show a full-width support form, and reset scroll on step changes. PR #1685 requires fresh hosted CI.

# 2026-12-05 — CPT Wizard sidebar

- PR #1685 moves the step list left and the active settings right, removes the duplicate accordion header, and tightens the introduction. Fresh hosted CI remains required.

# 2026-12-05 — CPT assignment alignment and Templates

- Follow-up to PR #1685 head `1c101384d6014797cf0025e1b97129e346b4ddb3`. Stack assignment controls on two aligned lines, rename Templates, and put anchored help above the sticky sidebar. Both targeted browser checks passed.

# 2026-12-05 — PR #1685 capability dropdown and Wizard cleanup

- Remove CPT Wizard descriptions and use the shared selector for role/user assignment rows, including searchable mapped capabilities with removable selections. Draw one separator between assignment groups.
- Follow-up to published head `f671849a0eae5a991119c12e1fb3ffd270b83e76`. Require fresh hosted CI after publishing.

# 2026-12-05 — PR #1685 CPT mapping and provider fields

- Restore the header above the left settings card, restore capability text inputs, add role/user mapping groups, and allow typed registered REST PHP class and function names.
- Targeted layout and save-contract browser tests, registered-symbol WordPress runtime checks, typecheck, lint, and build passed. Publish on top of `6ff84a1e05f373f49b07c64dd3b953d6d394e8a7`; hosted checks must run on the resulting head.

# 2026-12-05 — PR #1685 CPT editor layout correction

- Restore the title and Wizard toggle to the top of the left column. Show the Protection explanation below its select. Remove role and user editors from Capability map while retaining stored access rules, readable labels, and right-aligned mapping overrides.
- Parent published head: `82dd7010872b9ae449a5d402902545baf93845b2`. Require fresh hosted CI on the follow-up.

# 2026-12-05 — PR #1685 CPT editor follow-up

- Follow-up to published head `99f436d6830cddae58bb6bfd10bc89c0f1360c59`. Updated support sequencing, icon selection and preview, option grouping, sidebar Protection, Wizard mode, and CPT capability authoring.
- Custom REST controllers and functions resolve through installed integration provider IDs. Role and user assignments use CPT-scoped primitives and retain native object checks for meta capabilities. Standalone PHP export rejects rules or route callbacks that depend on this runtime.
- Local verification passed TypeScript, lint, admin build, targeted browser layout and save-contract checks, projector PHPUnit and WordPress Playground role, user, controller and callback tests. Fresh hosted CI is required before any merge.

# 2026-12-05 — PR #1685 CPT counters, Labels and Supports

- Based on `9645dcabf8171ae5475e373e97284c4f4e30d07e`. Added advisory name and label counts, consistent option spacing, Labels reset placement and danger styles, and optional custom support descriptions retained in definition payloads.
- Local checks cover the admin build, typecheck, lint and browser spec syntax. WordPress Playground browser checks passed for name and label counters, reset order and description round-trip through the mocked save route. Automatic approval review blocked the push, so hosted exact-head CI is pending.

# 2026-12-05 — PR #1685 CPT menu, icon and support UX follow-up

- Branch: `feat/cpt-support-feature-args-1495`, PR #1685. Starting head: `4b100cffc`.
- Replaced the visible numeric menu position field with a selector backed by existing WordPress dashboard menus. Added mutually exclusive Dashicon picker and Media Library image/SVG selection.
- Custom editor supports are now checked options with readable labels; Notes is only visible when Editor support is enabled. Removed the Settings level caption and right-aligned the All post types button.
- Added human-readable descriptions for core CPT/Taxonomy behavior and refined field, tab-adjacent, support, and icon-picker spacing.
- Verification passed: TypeScript typecheck, JS lint, CSS lint, package lint, admin build, `git diff --check`. PHP lint could not run because PHP is not installed. Push and require fresh exact-head CI before merge.

# 2026-12-05 — PR #1685 sticky CPT tabs and shared page frame

- Recovery: PR #1685 stale upload was reverted as `800c3988e18b1c4d74b59052e81fb9b910c87aeb`; the source tree again matches its complete pre-follow-up base. Local checkout is now aligned to that PR history. Re-applied the full CPT/Taxonomy editor follow-up as a real cherry-pick and corrected PHP coding-standard findings from the first attempt. Local TypeScript, JS/CSS/package lint, build, E2E spec syntax and diff checks pass; PHP/Composer are unavailable. Next: commit the PHPCS correction/changelog/state, push, and inspect all exact-head workflows. Keep draft until Browser E2E, WordPress E2E and aggregate CI pass.

- Latest screenshot work extends the CPT editor: taxonomy associations are plain three-column checkboxes with no per-option descriptions; new post type keys stay manually editable, use hyphens, and get `-2`, `-3` suffixes against the registered and WPEssential key catalog; the Labels tab exposes all 37 core label keys including `name` and `singular_name`, with section Reset and per-field Reset/Generate actions. The visible standalone Generated row is removed.
- Local TypeScript typecheck, JavaScript/CSS lint, admin build and diff hygiene pass. PHP and browser E2E runners are unavailable locally. Changelog and live progress are reconciled; publish this scoped follow-up and require a fresh exact-head workflow matrix.

- Latest screenshot follow-up is implemented locally: CPT editor tabs now stay sticky, use a single edge-to-edge white rail with horizontal angle-arrow paging, and open on the first section with other option sections hidden. Taxonomy retains its vertical all-sections navigation.
- Behavior controls now use a 50/50 row: label and description on the left, switch on the right. Field rows have improved spacing/alignment. Every WPEssential admin screen gets a 40px horizontal page gutter, full-bleed 40px-padded topbar and `#wpcontent { padding-left: 0; }`.
- Engine, typecheck, JS/CSS/package lint, build, CPT/Taxonomy browser spec syntax, benchmark JSON and diff checks pass locally. Publish the correction and require fresh exact-head hosted CI; standalone browser runner dependencies remain unavailable locally.

# 2026-12-05 — PR #1685 CPT tab regression correction

- Active issue #1495, draft PR #1685, queue slot `cpt-support-args-1495`, RB-0155. Existing latest CI-green source before this follow-up was `b58622e4a2e46140b59d57edb67bbb5185275a80`.
- Browser E2E `47504696660` on the previously published screenshot commit found two failures: a higher-specificity legacy CPT nav rule still forced wrapping, while removing the heading globally broke the Taxonomy workspace contract. Restored the Taxonomy heading/vertical tabs and applied nowrap/pill styling at the effective CPT selector.
- `npm run check:engines`, `npm run typecheck`, `npm run lint:js`, `npm run lint:css`, `npm run lint:package`, `npm run build`, both CPT/Taxonomy spec syntax checks, benchmark JSON parse and `git diff --check` pass locally. Browser dependencies and PHP/Composer are unavailable locally. Publish the scoped correction, then require a fresh exact-head workflow matrix before merge.

# 2026-12-04 — PR #1685 owner UI follow-up

- Active issue #1495, draft PR #1685, queue slot `cpt-support-args-1495`, RB-0155. Remote base `18e69046c00e13c4467949a979aec60b922ecb34`; current published head `6f033edc4c846cb806aba6a3b837ff82591a9436`.
- Head `43470bc1141d92d5f326a9567baa42f032c0c049` passed `composer gate:local` and 9/11 hosted workflows. Browser E2E `47364317482` found three test failures: stale CPT/Taxonomy back-link names and ambiguous day-1 selection across both visible months. CI Complete `47364317486` failed as aggregate. Follow-up head `78d5957f4a08f82af123f749a3563c9c9f39cfc3` passed local gate; Governance `47368825719` and Platform Compatibility `47368826025` passed, but Changelog `47368825764` failed because its incremental commit did not touch the entry. Seven other workflows were still running at the latest refresh. Changelog and checkpoint are being updated in the next coherent commit.
- Owner follow-up is implemented locally: date and range display `DD/MM/YYYY` with ISO date keys retained for filtering; input widths/background aligned to regular fields; editor back action at right with 20px icon; CPT/Taxonomy Built-in switch grouped with WPEssential; Taxonomy bulk controls stay enabled; editor Reset to Default reloads saved record; preferences precede Publishing; nested sidebar scrolling removed.
- Updated CPT/Taxonomy E2E assertions for Built-in, sidebar order/reset, date formats and drawer dismissal. Incremental changelog updated.
- Head `51578a0b001c0b5e04e5a4b8eecad29ce8800c6f` passed local `composer gate:local` and 9/11 hosted workflows. Governance `47369763674`, Changelog `47369763692`, CPT Runtime `47369763643`, Platform Compatibility `47369763489`, PHP Quality `47369763505`, Architecture `47369763389`, Taxonomy Runtime `47369763442`, Package `47369763556`, and WordPress E2E `47369763399` passed. Browser E2E `47369763365` failed one date-range test: after selecting Feb 1, the end-day locator did not find Feb 3; CI Complete `47369763702` failed as aggregate. Fix reacquires the February grid after the first selection; new exact-head gate and CI pending.
- Head `5c7dc3186f33566c21b72c9475418fa51b6acb42` passed `composer gate:local` and 9/11 hosted workflows. Changelog `47376804618`, Governance `47376804729`, PHP Quality `47376804775`, Architecture `47376804557`, CPT Runtime `47376804614`, Taxonomy Runtime `47376804654`, Platform Compatibility `47376804652`, Package `47376804685`, and WordPress E2E `47376804844` passed. Browser E2E `47376804714` failed only the date-range test: the February calendar scoping locator did not resolve after selecting the first date; CI Complete `47376804717` failed as aggregate. The test now selects first matching date cells from the combined grids in DOM order; the new exact-head gate is required.
- Head `f8472bc312a4a1db9a4c70a8d327c44287ab0da1` passed 9/11 hosted workflows including WordPress E2E `47380407706`; Browser E2E `47380407596` failed only the date-range day locator after rerender, and CI Complete `47380407580` failed as aggregate. The test now targets day indexes from fresh month-grid locators. New owner requests are implemented locally: tighter Built-in title pills with WPEssential inside, date icon separator/transparent hover, back action on title line, 50/50 CPT field rows, horizontal renamed CPT tabs without All, and three-column native checkboxes. Incremental changelog added; local build, typecheck, JS/CSS lint and PHP syntax pass; composer gate and exact-head CI pending.
- Owner-requested UI work is published in #1685. Keep it draft; merge only after the date-range regression and all required exact-head checks pass. Keep #1495 open for remaining T08 work.

# 2026-12-05 — PR #1685 browser audit repair

- Exact head `27d88f76c7ea4a3bf80e7e091d1ab1bb0506a4a4` passed hosted PHP Quality, WordPress E2E, package, compatibility, runtime, architecture, changelog and governance. Browser E2E attempt 3/job `145583531210` was cancelled after it exposed stale switch-role assertions for Trackbacks/Public, the old “Editor supports” tab name, and the date-range end-day locator disappearing after rerender. CI Complete `47414521212` failed as aggregate. A new run attempt on the same source is in progress but is superseded by this source repair.
- Current repair changes the CPT assertions to native checkbox/current tab names and reanchors the range calendar to the selected month before rebuilding. A date end-cell visibility assertion guards the rerender. Node engine/typecheck/JS/CSS lint/build passed on the previous exact head; PHP/Composer are unavailable here. Run those Node checks again, then push this repair with the incremental changelog and state updates; fresh exact-head workflows are required.

# 2026-12-05 — PR #1685 date-range outside-click diagnosis

- Published source head `d764275a991b8678c34fd7e8520157d9db7371d7` passed hosted PHP Quality, CPT Runtime, Taxonomy Runtime, WordPress E2E, package, compatibility, architecture, changelog and governance. Browser E2E `47496001164` failed only the shared date-range picker test (47 passed); CI Complete `47496001100` failed as aggregate.
- Retrieved and inspected the Browser E2E artifact. After selecting the start date, the date textbox updated but the dialog closed: the grid rerender detached the clicked target before the document listener checked containment. The repair changes outside-click detection to use `event.composedPath()` and adds the test's end-date visibility assertion. Re-run Node checks and exact-head CI; no merge until all required workflows pass.

# 2026-12-05 — PR #1685 CPT screenshot correction

- Exact published head `b58622e4a2e46140b59d57edb67bbb5185275a80` passed 11/11 hosted workflows, including Browser E2E 48/48, WordPress E2E 58/58, and CI Complete. PR remains open and draft.
- New screenshot feedback is implemented locally: counters render above fields; basic CPT fields now have authored descriptions and otherwise-undescribed editor controls receive a contextual hint; row padding/dividers and 50/50 spacing are applied. Removed the redundant Other options heading and made CPT tabs a single-line horizontal strip.
- Restored Behavior options to toggle switches with a 50/50 description/control layout; Supports remains three-column native checkboxes without pill borders or backgrounds. Added focused browser assertions; local verification and publication are pending.
- Published the screenshot corrections to the existing draft #1685 branch as commit `66bd203c2f57c1981e061f7458c8e6d7763a8d29`. Engine/typecheck/JS/CSS/package lint/build, E2E syntax and diff checks pass locally. A targeted local browser run could not start because test-only Playwright/WordPress Playground dependencies are absent. This checkpoint/changelog reconciliation is part of the final branch update; run hosted exact-head CI on that result.
- Governance run `47504300561` on head `75966b543053b253817b7d76fd17bf6701a0f3e8` failed `git diff --check` on `config/coordination/runner-benchmark.json`, whose remote blob contained binary/trailing bytes after the large-content API transfer. Local JSON parses cleanly. The follow-up re-uploads the exact file content in small chunks; retain the gate and run a fresh exact-head matrix.

# 2026-12-05 — PR #1685 accordion and taxonomy labels follow-up

- Based on exact PR head `005dc102316be19e12b48cb0388dc1283509ac2e`, replaced CPT/Taxonomy option tabs with individually collapsed sections and preserved the wizard's current-step behavior. Section summary retains the Labels reset action; section body no longer repeats its title/description.
- Custom support choices now render after built-in Supports as the same native checkbox style; repaired the Add support row sizing and removed the divider beside Notes.
- Taxonomy label options now include editable plural and singular names, bringing the available label keys to 30. Taxonomy edit continues to use the shared builder UI and loads into the dedicated editor URL.
- Updated browser specs for the accordion and label set. Local checks pass: Node syntax checks, typecheck, JS/CSS/package lint, build, and `git diff --check`. PHP/Composer and browser E2E were not available locally. The current exact-head Browser E2E and WordPress E2E were still running/failing respectively on the previous UI source; fresh hosted CI must run after publication.

- Exact head `6f033edc4c846cb806aba6a3b837ff82591a9436` passed 10/11 workflows; WordPress E2E `47384942769` passed. Browser E2E `47384942725` failed four outdated assertions: CPT Behavior/Supports are now checkboxes, CPT navigation is horizontal/static and has no All tab, and date-range selection needs stable ISO day targeting. Test and date-key selector fixes prepared; local environment became unavailable before rerunning composer gate.
