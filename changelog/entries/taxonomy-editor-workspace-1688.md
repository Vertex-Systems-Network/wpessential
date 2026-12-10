# 2026-12-07 — Issue #1688 Taxonomy New/Edit UX

- 2026-12-10: Replace the callback-based partial sharing with one data-driven renderer for both CPT and Taxonomy New/Edit. `CustomPostTypeEditorConfig` and `TaxonomyEditorConfig` supply field keys, titles, help text, descriptions, choices and visibility metadata; `BuilderEditorScreen` renders the shared fieldset, input, select, checkbox, textarea, actions and publishing markup. Compound editor-support, icon and capability-assignment widgets live in one shared UI class. Taxonomy routing, capabilities and visibility scripts bind the rendered controls without injecting another layout. Preserve the separate registration/save adapters and move dynamic support-argument schemas outside the counted Supports section. Add common-renderer contract and escaping tests; TypeScript, JS/CSS lint and admin build pass. Exact-head PHP and browser gates remain required before merge.
- Follow-up: Plugin Check rejected the unchanged 7.1 readme compatibility marker after WordPress 7.2 released. Raise the marker to 7.2 with matching engineering contract and add 7.2/PHP 8.2 and 8.5 to the compatibility matrix; the declaration is conditional on the exact-head compatibility jobs succeeding. The earlier PHP Quality, CPT Runtime, Taxonomy Runtime and Architecture jobs passed; browser evidence and the final revised head remain required.
- Fix the canonical `wordpress-org/readme.md` source as well as generated `readme.txt`; the first 7.2 follow-up failed the engineering readme synchronization guard before runtime and compatibility tests. The next head must rerun those checks.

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

- Owner follow-up in progress: consolidate taxonomy bootstrap into main.js, repair switch thumb positioning, default new definitions to Active, label the initial action Activate, redirect successful first creation to the list, and expose the existing consent-backed Trash lifecycle in the editor. Shared editing for built-in registrations and matching initial skeletons remain unfinished. Do not treat this working revision as acceptance complete.

- Route existing WordPress/theme/plugin CPT and taxonomy Edit actions to the editor route and render their allowed override fields through BuilderEditorScreen. Preserve unedited override values in native nonce-protected submissions, keep registration keys read-only, and retain the existing override ability and sanitizer. Add paired native-submission contract coverage. Add initial list/editor skeletons using their actual layout proportions; correct dormant-field contrast and legacy section-title helpers. Runtime/browser verification remains required.
- Follow-up: apply WordPress PHP formatting to the existing-registration config and remove the remaining standalone taxonomy asset verification loop. Update browser expectations for Activate/Save labels and first-create list navigation, with explicit Active-default checks on both new editors. PHP8.2 syntax and native render smoke pass; local PHPCS reports no errors on the new renderer (syntax sniff separately checked through PHP token parsing).

- Correct the package builder itself to require the unified main entry instead of taxonomy artifacts, allow PHP numeric select-option keys in the shared schema contract, and remove whitespace from the create-redirect browser assertion. These were caught by the next hosted package/PHPStan/diff gates.
- Update architecture artifact validation to check only the emitted unified `main` and `ui` bundles after taxonomy was folded into `main`.
- Bind Taxonomy to the shared visibility-level controller, expand custom-support fields across the wizard stage, and update browser/WordPress E2E flows for shared sections, active-first creation, list redirects and saved-only trash.

- Corrected the shared visibility toggle against WordPress core checkbox styling so the 38×22 track stays aligned and the white thumb cannot turn black or expand on CPT/Taxonomy screens. On hidden CPT/Taxonomy editor routes, restore the WPEssential parent menu and corresponding list submenu highlight. Re-synchronize tier visibility in the shared editor workspace when the user changes level.

- Follow-up: guard the menu-highlight filters for lightweight controller harnesses where WordPress hooks are not loaded, based on the PHP runtime result; keep field visibility owned by the existing level and dependency handlers.

- Follow-up: capture taxonomy saves at the request route and fulfill before first-create navigation, preventing aborted response-body reads. Add an E2E assertion that CPT and Taxonomy editor routes highlight their WPEssential parent and matching list submenu.

- Follow-up: resolve the taxonomy save capture only after the intercepted response is fulfilled, keeping the first-save redirect and test continuation ordered after the browser receives the successful JSON response.

- Follow-up: register hidden editor routes under the WPEssential menu parent and remove only their sidebar rows, so WordPress resolves the parent menu naturally. Keep the builder list highlighted on editor routes. Add a click fallback for settings-level radios and compose Playwright route handlers with fallback so first-save capture does not conflict with list mocks.

- Follow-up: make the editor-support fieldset and its grid explicitly span the full wizard stage, preventing the custom support editor from inheriting a narrow flex column. Update workspace action assertions to match the visible controls on an unsaved entry.

- Follow-up: keep editor submenu registrations intact so WordPress continues resolving the route; hide only the duplicate editor link in the admin menu UI. The earlier removal call interfered with route/menu resolution in packaged E2E.
- Follow-up: place the consent-backed Move to Trash action with a delete icon beside the Publishing heading in both shared editors; keep it hidden for unsaved entries and disabled for locked entries.
- Follow-up: use the trash icon alone for the Publishing header action, with an accessible name and tooltip on both CPT and Taxonomy editors.

- Restore the Supports checkbox grid to three desktop columns in standard and wizard editors; retain the narrow-screen single column and full-width custom support controls.

- Correct the Supports cascade in the shared workspace: override the more-specific generic one-column rule and remove the outer three-track fieldset in standard mode, so the inner grid fills the panel in both modes.
- Add browser geometry assertions for three distinct columns on one row and a full-width grid in standard and wizard Supports sections; local browser execution unavailable (Chromium download HTTP403).

- Keep Add custom editor support on a separate full-width row in standard and wizard modes; custom checkboxes continue directly after core supports through the display-contents list.
- Remove text-input classes from schema checkboxes, restore compact taxonomy checkbox sizing, and add case-insensitive taxonomy search that filters choices without changing selections.
- Move Labels Regenerate and Reset into one header group before the count; remove per-field actions in both editors. Regenerate fills missing/generated CPT labels while preserving explicit overrides; taxonomy keeps its server-generated placeholder semantics. Both actions remain available together in the wizard footer.
- Fill Permissions and Capability map fieldsets and inner grids to the same width as other sections.
- Validation: TypeScript, JS/CSS lint, admin build, PHP8.2 syntax parse, test syntax and isolated label regenerate/reset behavior checks pass. Browser regressions updated for header order, custom support span, taxonomy search/selection and permission widths; browser execution remains unverified because Chromium is unavailable and its download returns HTTP403.

- Show Labels header Regenerate/Reset actions only while their disclosure is open; active wizard footer actions retain their existing visibility. CSS lint and admin build pass; live browser verification remains unavailable.

- Consolidate every configured field through `BuilderEditorSchema::screen/field`: canonical type, label, description and options data, preserving legacy aliases at the normalization boundary, field IDs, adapter attributes and section order. Add shared declarative field/section visibility evaluation.
- Build both Labels sections through `BuilderEditorSchema::labels` and one metadata-driven `core/builder-labels` binder. Remove separate module-owned autofill construction and the Taxonomy placeholder/state/reset UI; use the same automatic select, input rows, accessible states and generate/reset behavior. Taxonomy retains its persistence/import adapter and omitted/boolean payload semantics.
- Preserve explicit saved labels, generation families, native override submissions and existing field options. Fixture inventory comparison preserves all 98 CPT and 74 Taxonomy field IDs; the intentional type change is Taxonomy automatic labels from a switch to the common select. No CSS/layout redesign or data migration.
- Add canonical-schema/label-control/visibility PHP contracts, shared binder/persistence model checks and updated Taxonomy browser expectations; document the extension contract and reconcile README.
- Validation: six PHP renderer/schema/default/escaping/native-save contract methods pass in PHP8.2 WASM; field inventory compatibility and shared CPT/Taxonomy generation/reset/visibility/override persistence checks pass. TypeScript, JS/CSS lint, admin build and browser-test syntax pass. Real browser/E2E and hosted exact-head PHP Quality remain pending; no merge/release claimed.
