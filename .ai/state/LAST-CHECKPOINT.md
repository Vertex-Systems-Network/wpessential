# 2026-12-04 — #1685 CPT/Taxonomy listing UX follow-up

- Continued owner QA on the shared CPT and Taxonomy listing: Show Default controls registered rows; bulk controls are available above and below the table and remain scoped to applicable visible records; Duplicate creates a validated draft copy and opens its editor.
- Repaired the Show Default input binding (the ID belongs to the switch input), and added paired CPT/Taxonomy browser regression coverage for hiding and restoring registered WordPress rows. Balanced body gutters, preserved the edge-to-edge header, reinforced WPE hover styles for selects, inputs, row actions, tooltips and pagination, and made page-number commits restore a minimum of 1.
- Added taxonomy import access from the Taxonomy list and count tooltips/links for attached taxonomy and post-type cells. Shared header and toolbar geometry now preserves body gutters while the WPE topbar reaches the viewport edges.
- Local verification passed on this revision: TypeScript, Biome, CSS lint, package lint, admin build, E2E spec syntax checks and git diff --check. PHP is not installed locally; exact-head CI remains the required PHP/runtime/browser gate.
- Latest owner QA follow-up: full month names and month/year selectors in each date-range calendar, time menu closes on a repeated click, table row checkbox is top-aligned with the name, and default registered-row Trash turns red on hover. Shared list lifecycle shows bulk actions only for editable custom definitions; WordPress-registered rows are outside that handler.
- Local TypeScript, JS/CSS lint, package lint, admin build, E2E syntax and diff checks pass. Composer/PHP are unavailable locally. Published commit `249a795bf636c02455e3efa52ccb9156de494f71` to PR #1685; exact-head RB-0155 checks are pending. Previous cfa head's Browser Accessibility run was cancelled and CI Complete failed as a result.
- Browser logs for `249a795bf636c02455e3efa52ccb9156de494f71` showed Browser E2E cancelled at its 30-minute job timeout after stale expectations for the removed saved-list heading/empty state, taxonomy status and row markup, and a missing lock tooltip caused retry delays. Updated those tests to current UI behavior, routed taxonomy Edit through the shared hover action helper, added the contextual lock tooltip, and fixed registered-row Trash hover specificity. Local typecheck, JS/CSS/package lint, admin build, modified E2E syntax and diff checks pass. Pushed `b5520f447c12f99a1dcd74127488dc44f8c5263a`; exact-head RB-0155 workflows are running (Browser 47300037415, PHP 47300037408, Compatibility 47300037300, Package 47300037222, Architecture 47300037253, Taxonomy 47300037250, CPT 47300037230, Changelog 47300037342, WordPress E2E 47300037365, Governance 47300037328, CI Complete 47300037340).
- The final browser audit found additional adjacent specs still asserting legacy CPT/Taxonomy table names, runtime-health columns, or Published/Draft labels. Updated those selectors and scoped the shared accessibility contract to semantic labels plus explicitly authored help, consistent with the concise-description UI. Follow-up commit is pending exact-head CI; results from `b5520f4` are superseded once it is pushed.

# 2026-12-04 — #1683 merged; trusted provider reconciliation active

- PR #1683 exact head `0e227d43f58c368816bd2c6afa85e1d44104aebe` passed Browser E2E Accessibility 47211531083, WordPress E2E Audit 47211530933, Architecture Guards 47211530848, Distributable Package 47211531143, Governance Gate 47211531487, Changelog 47211531341 and CI Complete 47211530855; merged as `ba854301aaf19c706c3d30d4c6b5ad7d70061662`. The paired CPT/Taxonomy description audit passed after excluding action/search controls and adding descriptions to linked post-type options and the CPT UI taxonomy JSON field.
- PR #1684's previous exact head `086f43c9a10271de110937bc49c53d15667fe99a` had 11/11 green before sibling merges but was stale and non-mergeable. Its branch is now integrating the merged #1683 main; automatic source merge succeeded, and shared checkpoint, README, queue and runner records are being reconciled. Exact-head CI is required before merge.
- Keep CPT settings limited to trusted registered meta-box provider IDs. Arbitrary PHP callbacks/classes and custom REST routes/controllers remain outside the CPT scope; typed support schemas remain a separate follow-up.
- RB-0153 is PASS for merged #1683; RB-0154 is IN_PROGRESS for reconciled #1684 exact-head acceptance.

# 2026-12-04 — T08 import merged; editor UX reconciliation underway

- PR #1681 exact head `79856292597c73bd915cb46cfdf403c71b7589cd` passed all 10 required workflows (WordPress E2E Audit 47200423557; CPT Runtime 47200423657; Architecture Guards 47200423334; Distributable Package 47200423325; CI Complete 47200423247; Browser E2E Accessibility 47200423233; Governance Gate 47200423238; Changelog 47200423307; PHP Quality Toolchain 47200423331; Platform Compatibility Matrix 47200423321); no failed or pending checks and no unresolved review threads. It merged as `dcfd6ccace9410621b5026cee9eb730073393f4c`. Import remains one-record preview plus confirmed create-only draft save; it does not execute callbacks/PHP, overwrite, bulk import or publish. Issue #1495 remains open.
- PR #1683 exact head `cbda17570c7d23ecb7866e31b883122ac4c6002b` had all 7 required workflows green before #1681 merged. The merge advanced main and made #1683 stale/non-mergeable; its scope explicitly requires sibling reconciliation. A clean isolated worktree is integrating both branches. Runtime source and tests auto-merged; shared checkpoint, README, queue, runner and gap-matrix conflicts require truth reconciliation.
- Manual acceptance audit found the previous #1683 head had no test proving every CPT/Taxonomy setting control receives a meaningful accessible description. Add a paired form-field description coverage assertion and repair any uncovered controls before exact-head CI. No claim of completion until that CI passes.
- #1684 remains draft. Its previous 11/11 checks passed, but it must be reconciled after #1683 and receive fresh exact-head CI. Trusted provider IDs only; no arbitrary class/callback input. Typed supports arguments remain a later separately bounded T08 task.
- RB-0152 is PASS for the merged #1681 head; RB-0153 is immediate exact-head verification for reconciled #1683; RB-0154 is captured as blocked on #1683 integration for #1684.

Earlier checkpoint history (including T04 and WP15 acceptance) is retained in immutable main commit `a4c5d63396b8b9cfbc809c881e17928010063742` at `.ai/state/LAST-CHECKPOINT.md` and existing archives.

Earlier T05 progress is retained in immutable main history as referenced above.

# 2026-12-04 — T08 REST policy accepted; builder UX refinement staged

- PR #1679 exact head 56ba5aff7d4e1676d67c81d06355f8fa8a9a838d passed 11/11: Governance 47179063204, Changelog 47179063189, PHP 47179063023, Architecture 47179063057, CPT 47179063196, Taxonomy 47179063045, Compatibility 47179063086, Package 47179063244, Browser 47179063103, WordPress E2E 47179062893, CI Complete 47179063186; zero behind, no unresolved reviews; merged bb310b2ef2320624c50b40ec5386c7b15e038c7c. #1495 remains open.
- PR #1683 merged at `ba854301`; accepted CPT/Taxonomy cards, validation/help behavior, and option-description audit. Full exact-head evidence is in README.

- T08 second bounded tranche: CPT label generation now uses the editor templates at the canonical projector, with automatic opt-out, hierarchy-aware parent labels, preserved explicit overrides (even exact matches), per-field state/reset and browser/projector regression assertions. Source f554e1e stacked on REST PR #1679 head 56ba5af. Existing absent automatic_labels uses documented default; explicit false remains native. RB-0151 pending exact-head; no production data migration. Remaining CPT UI import, trusted meta-box provider, typed structured support argument schemas.

- PR #1680 exact head 8c883f10ff4f54c861a18c89c74effe416ce70b5 passed all 10 workflows: Changelog 47182201125, Governance 47182201122, PHP Quality 47182201329, Compatibility 47182201070, Package 47182201067, CPT Runtime 47182201118, Architecture 47182201064, Browser 47182201161, CI Complete 47182201075, WordPress E2E 47182201436; zero unresolved reviews and accepted parent tree matched. Merged 7042e2ee0ebf5c34d49a14971da9f9a7c1910e86. #1495 remains open.
- Owner layout correction: keep Basic first in the main column; move only Editor sections out of the right settings rail into a sticky left nav beside the selected option panels. The Editor settings rail remains unchanged.

# 2026-12-04 — PR #1684 layout pushed; fresh CI active

- Pushed layout correction, CPT/Taxonomy assertions, changelog and compact-state fix to #1684. Basic is first; Other Options contains the sticky left Editor sections nav and selected option panel; far-right Editor settings stays intact.
- An initial API update truncated the large README/runner benchmark blobs; both complete files were restored and remote tree verified against the local review tree. Intermediate CI found that the README restore commit lacked an incremental changelog touch; this follow-up records it. Fresh RB-0154 exact-head CI is required before merge.


# 2026-12-04 — T08 typed CPT support arguments staged

- PR #1684 layout correction merged as `18e69046c00e13c4467949a979aec60b922ecb34` after exact head `6b24045e4e8baea7fce3f38cb88bb837e31f9cbb` passed 11/11 required workflows, including WordPress E2E Audit and CI Complete after retries. RB-0154 PASS.
- T08 #1495 typed support feature arguments are staged separately: trusted plugin-registered schemas, allowlisted built-in support keys, strict boolean/integer/bounded-string/enum values, UI and projector/export assertions. No free-form maps, executable values or storage migration. RB-0155 immediate exact-head merge gate; candidate PR pending push.


# 2026-12-04 — PR #1685 opened; initial changelog gate repaired

- Draft PR #1685 head `d7b202c87964997eae33b8db19ad6c8056d76b3d` opened from main `18e69046c00e13c4467949a979aec60b922ecb34`. Initial CI started; Changelog 47233400359 failed because the new entry used a section heading instead of the required top-level `#` heading. Corrected the entry and updated queue/runner/README/state; fresh exact-head CI is required.


# 2026-12-04 — PR #1685 TypeScript build repair

- PR #1685 head `b566fe7068e67cda2be9b09e4a0d80a4541bd088` passed Changelog 47233750241 and Governance 47233750249. Browser E2E Accessibility 47233750070 failed in the admin build typecheck: parsed `CptBootstrap` omitted `supportArgumentSchemas`, and `collectCptEditorRequest` referenced an unpassed `bootstrap`. Fixed parser fallback and both request call sites. Local `npm run lint:package`, `npm run typecheck`, `npm run build:admin`, `npm run lint:js`, `node --check` and `git diff --check` pass. Commit and push this correction with changelog update; fresh exact-head CI required.

# 2026-12-04 — PR #1685 listing UI refinement

- Audited the accumulated CPT/Taxonomy listing feedback against the shared table and custom date picker. Added Previous week/month/year presets; moved bottom pagination/bulk controls outside the table frame; aligned the toolbar, select controls and checkboxes; replaced the page number spinner with digit-only input plus ArrowUp/ArrowDown support; and filtered bulk actions by eligible selected-row states. CPT and Taxonomy both use the same behavior. Local JS lint, CSS lint, TypeScript, admin build, package lint and `git diff --check` pass. PHP CLI is unavailable here; verify PHP/runtime and browser workflows on the pushed exact head before treating QA as complete.
- Exact-head CI passed PHP quality, CPT/Taxonomy runtime, compatibility, architecture, changelog, governance and distributable package. WordPress E2E had 55 passing cases and three stale-selector failures: the list CTA changed to `Add New`, lifecycle actions are `Activate`/`Deactivate`, and the import dialog received a longer title. Updated the CPT, Taxonomy and WP-env acceptance selectors to the shipped interface. Browser E2E Accessibility was cancelled on the preceding head; rerun both browser workflows on this follow-up.

- Continued the CPT/Taxonomy listing work: title controls, full-height fixed settings drawer, compact visible-column table sizing, screenshot-style count filters, title-hover text actions and inactive eye-off status.
- Exact-head local TypeScript lint/typecheck and diff whitespace checks pass; PR CI is being refreshed.
- The first listing refinement run exposed output-escaping violations in the new header controls; switched to the existing escaping Icon/Button components and then tightened count filters, footer column visibility and content-fit list sizing. Refresh exact-head CI after this correction.
- Owner requested all filters remain available, title-adjacent icon controls (including CPT UI import), equal refresh/settings heights, WP-style spaced row links, and a viewport-pinned full-height drawer. Applied those changes; run exact-head CI again.
- Exact-head CI isolated a PHPCS multi-line Button::button formatting error in both page headers; corrected the calls to one argument per line before the next refresh.
- Continued the CPT/Taxonomy listing refinements: Settings drawer title, fixed Name column, title-control tooltips, date/range and count filters, transparent filter views, and persistent table/bulk controls for infinite loading. Local CSS lint, Biome, TypeScript typecheck, admin build and diff whitespace checks pass.
- Cross-checked current list requirements; fixed the refreshed-row inactive marker to use the same eye-off icon as server-rendered rows. All lifecycle filters and filter selectors remain present.
- Added persistent filter visibility settings (Taxonomies/Post Types and Status default on), forced search in every toolbar dropdown, and replaced native date inputs with the WPEssential calendar popover. CSS lint, Biome, TypeScript, admin build and whitespace checks pass.
- Improved the CPT UI import modal with a full-width line-numbered JSON editor, local syntax validation, formatting, and clear server preview step; added custom per-page sizing (1–500). Biome, TypeScript, CSS lint, admin build and diff checks pass.
- Refined list table interaction: reserve action-link space to prevent hover movement, match header/footer label sizing, and set consistent checkbox column geometry.
- Final visual audit moved status/filter controls onto the gray canvas outside the white table frame, matched buttons/dropdowns/paging controls to 40px fields, tightened status count gaps, and preserved row height during hover with accessible focus reveal. All local lint/type/build checks pass.
- Traced exact-head WordPress E2E failures to row-action checks racing the final release of the list's asynchronous busy guard; updated the shared click helper to wait for the CPT/Taxonomy root to settle after each action.
