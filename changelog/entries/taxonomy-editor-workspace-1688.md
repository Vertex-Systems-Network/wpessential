# 2026-12-07 — Issue #1688 Taxonomy New/Edit UX

- Follow-up: keep the Add taxonomy heading and Wizard switch in one top header row, with the switch aligned right; render Linked post types at full field width and retain the default `post` association.
- Match the CPT workspace width for taxonomy option groups and place Protection beside Status as an Unlocked/Locked select with its description beneath. Keep taxonomy and CPT registration/save schemas separate while sharing their workspace shell and field presentation.
- Updated browser assertions to use visibility levels and open the relevant option sections instead of relying on the removed Find setting control. Local TypeScript, JS/CSS lint, admin build, E2E spec syntax, and diff checks pass; PHP/Composer and local browser runtime are unavailable. Fresh exact-head hosted CI remains required.
- Follow-up: route those browser checks through the editor's actual Advanced/Expert disclosure summaries, which contain their nested policies, and place Status/Protection in the same two-column layout as CPT.
- Published in commits `1e3eb3ef2928b8a925c13df1ba3b2dc4874404cb` and `e423cd2d0fb6d62b46e8939624b8ad6d2a8cf202`; exact-head CI is in progress. PR #1688 remains draft.
- Follow-up: preserve level-three semantics on workspace accordion titles, including the restored heading structure expected by nested Advanced/Expert controls; added an accessibility assertion.
- Semantic heading correction published as `103d7822bd2f786dad45253fdd7303b6cf3c7c0a`; exact-head hosted checks are running. PR #1688 remains draft.

- Remove the Taxonomy Find setting control and use the same persisted Essential/Advanced/Expert visibility behavior as the CPT editor.
- Move Linked post types immediately after the taxonomy key and use the shared searchable multi-select; retain external-key entry and save/import round-tripping.
- Place Wizard mode in the Add taxonomy header and reuse CPT's non-clickable timeline, completed-step checks, left navigation and right settings stage.
- Render Taxonomy and CPT descriptions as textareas and update editor/import serialization to read them correctly.
- Local engine check, TypeScript, JS/CSS/package lint, admin build, JSON validation and E2E spec syntax pass. PHP is unavailable locally. Browser E2E could not launch because the Playwright Chromium download returned HTTP 403; hosted exact-head CI is required before merge.
- Follow-up: fixed PHPCS escaping and multiline-array errors in the external post-type field; hosted PHP and taxonomy runtime jobs had stopped at source validation before runtime tests.
- Follow-up: compacted the resume checkpoint after Architecture Guards flagged it above the 16 KiB state limit; recorded the exact-head CI outcomes and next action.

- Opened draft PR #1688 at initial implementation head `a491eba86326dec26b0cdfa322d70bd28479e32a`; exact-head hosted CI must pass on the final branch head after state reconciliation.
- Replaced the duplicated CPT and Taxonomy editor shells with `BuilderEditorScreen`, a single PHP renderer used by both New/Edit screens for the panel, title, visibility-level navigation, Basics heading/grid, and form frame. Taxonomy-specific controls and schemas remain in the Taxonomy controller.
- Taxonomy Visibility checkboxes now use the same shared description-and-right-toggle row transformation and layout as CPT. Shared Basics field styling is applied to both forms. Added browser assertions for the common frame and shared behavior rows.
- Admin build passes. Local browser E2E starts WordPress Playground but cannot launch because the environment has no Playwright Chromium executable; exact-head hosted CI remains required. PHP/Composer are unavailable locally.
- Hosted PHPCS then identified two raw fixed-markup output sites in the CPT controller. Added the explicit safe-markup annotations and wrapped the long shared-renderer expressions; rerun exact-head checks after this correction.
- Refined the shared renderer into a data-configured screen: CPT and Taxonomy now pass Basics field arrays, option-section arrays, publishing fields and action arrays into one renderer. Module-specific complex controls remain render slots so their existing behavior stays native to each module; repeated text/textarea, checkbox, select, status and button layout is produced by the common component. Removed the duplicated field helpers and added common-frame assertions to both editor E2E specs.
- The first configuration-driven hosted PHPCS run also enforced the repository's multiline associative-array and callback style. Reformatted the screen schemas accordingly and added the missing fixed-markup output annotation; rerun the exact-head quality suite.
- Removed a redundant integer-key check from shared select-choice normalization after hosted PHPStan identified it; exact-head PHP quality now passes. Full runtime and browser workflow matrix is running on the corrected commit.
- Completed the shared option-section renderer: titled config entries now use the same fieldset, legend, tier visibility and section shell for both CPT and Taxonomy, including callback-backed custom controls. CPT Editor supports and Taxonomy Labels/Advanced/Expert groups now provide content to that common shell; Taxonomy's optional boolean selects use the shared field wrapper. Added browser assertions for the shared Taxonomy fieldset structure.
- Removed the remaining Taxonomy-only field layout wrappers from label and runtime-provider controls by using the common `Field::wrap` contract. Label fields now show the same 30-character counters as CPT labels, and individual/bulk label resets use the shared danger button.
- Hosted PHPCS then flagged the multiline Field wrapper echo as unescaped output. Store the already escaped field markup before output and apply the repository's narrow safe-markup annotation; the runtime jobs had stopped at the same source-validation gate. Recheck the updated exact head.

- Remove the Taxonomy-only navigation styles and section wrapping branch so configured fieldsets use the same workspace presentation path as CPT. Fix the shared normal-mode options grid to one full-width column. Align browser fixtures with collapsed sections, existing post-type selections and the relocated Wizard timeline; use a string for the Protection select in the WordPress audit. TypeScript and admin build pass; browser verification remains pending.

- Verify full-width sections by comparing their actual rendered width with their parent, because computed CSS width is returned in pixels. Browser verification remains pending.
