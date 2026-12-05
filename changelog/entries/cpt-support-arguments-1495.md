# Typed CPT support feature arguments

- Replaced the numeric CPT menu position control with a selector for existing WordPress admin menus. Added mutually exclusive Dashicon and Media Library image/SVG icon modes, readable checkbox labels for custom editor supports, and conditional Notes visibility under Editor support.
- Removed the Settings level caption, right-aligned the All post types action, expanded human-readable CPT/Taxonomy field guidance, and refined option-row, support, and icon-picker spacing to prevent cramped labels and descriptions.
- Updated CPT editor coverage to recognize the existing-menu selector while retaining `menu_position` compatibility for older definitions and imports.

- Added a taxonomy runtime-provider extension filter and typed plugin argument schemas with bounded boolean, integer, string and enum controls; schema values validate server-side and compile to native taxonomy registration args.
- Core-owned taxonomy argument names are reserved, so plugin schemas cannot override core visibility, labels, rewrite, capabilities, REST or callback settings.

- Added trusted plugin registered typed schemas for native CPT editor support arguments, with strict schema/value validation and editor controls for registered boolean, integer, string and enum settings.

- Support arguments reject unknown providers, fields, types and values; arbitrary maps, callbacks and executable descriptors are not accepted.

- Continued the CPT/Taxonomy edit-screen pass: editable new CPT keys keep WordPress-style uniqueness suffixes; CPT options now include child Editor Notes support, multiple validated custom supports, a selectable capability type, existing admin-menu parent choices, Dashicon and Media Library icon choices, and a REST Controllers tab that follows the REST switch.
- Moved the CPT REST base into REST API Controllers and kept taxonomy editing on the shared tiered editor workspace. Added friendlier section descriptions and aligned label actions with the WPEssential button styles.
- Saved CPT runtime keys remain immutable until an explicit content migration workflow is implemented; the editable key is supported during creation only. The Abilities API / AI guidance controls shown in the reference are not part of the current CPT definition contract and were not added as decorative, nonfunctional fields.
- Converted CPT and Taxonomy option tabs into individually collapsible sections that start closed, with their headings/descriptions consolidated and the Labels reset action moved into its section summary. Kept the guided wizard working with the new sections.
- Removed the visual Notes divider and repaired custom support controls: new support keys appear as native checkboxes in the Supports grid directly after built-in supports, and the Add support button stays aligned beside its input.
- Expanded Taxonomy label authoring to include editable plural and singular name labels alongside the complete existing WordPress taxonomy label set, and kept label sections collapsed when opening or editing a definition.
- Updated the editor browser assertions to follow the accordion layout and expanded Taxonomy label coverage from 28 to 30 keys.
- Added browser assertions for Notes divider removal and custom support placement directly after built-in Supports.
- Preserve unchecked custom support choices when adding or removing another support, so an off option stays available to turn back on.
- Updated the Taxonomy label policy unit inventory to cover the 30 supported WordPress label keys, including plural and singular name overrides.
- Local typecheck, JS/CSS lint, admin build and diff checks pass. Hosted exact-head CI remains pending.
- Fixed the PHP coding-standard findings from the first follow-up run: formatted the menu/media/capability controls, marked toolkit-rendered buttons as trusted output, and expanded inline validation branches. This changes presentation/formatting only; rerun PHP Quality and runtime suites on the new exact head.

- Continued the shared CPT/Taxonomy list audit: removed sticky viewport height from the table shell, expanded the table to the available width, improved no-results states, and kept footer pagination outside the table with no duplicate footer headings or bulk controls.
- Extracted pagination into a reusable shared component; aligned paging, select, date and button heights; kept calendar icons in place, added picker Close/Clear controls, widened the range field/sidebar, and improved selected-date and custom time controls.
- Reset the builder header to full-width square edges and right-aligned page actions; applied the same shared UI behavior to CPT and Taxonomy listings.
- Tightened the grid spacing between status views, filters and table; kept the time controls neutral and aligned to the house input style.
- Updated browser audits to scope Add New to the builder title and hover the Name cell before invoking hover-only row actions.

- CPT definitions without `support_arguments` retain their existing `supports` list. No storage migration is required.

- The initial PR changelog gate required a top-level entry title; the entry heading was corrected.
- The first browser workflow typecheck exposed a missing bootstrap argument at the request collector; wired the parsed schema catalog through both collector call sites.
- The bootstrap fix was published in draft PR #1685; rerun exact-head PHP, package, browser and WordPress CI before merge.
- Refined CPT and Taxonomy builder spacing, aligned schema argument fields in a responsive grid, and removed repeated helper descriptions from controls whose labels are self-explanatory.
- Updated both CPT and Taxonomy listings with WordPress-style row actions, active/inactive count tabs, configurable columns, pagination or infinite loading, and Add New/table settings controls.
- Made taxonomy runtime-provider merges idempotent for identical built-in registrations, preventing duplicate core defaults from blocking WordPress startup.
- Kept empty taxonomy terms in listing counts and marked generated icon/status markup as trusted renderer output for PHP quality checks.
- Completed the PHP quality cleanup for taxonomy listing renderers and typed provider registries.
- Fixed the Show Default checkbox binding on both list screens, balanced body gutters while keeping the header edge-to-edge, and reinforced dropdown, row-action, field, tooltip and pagination hover states with a non-empty minimum page number.
- Fixed WordPress E2E row-action synchronization so confirmation-required Trash/Delete actions can reach the confirm dialog before waiting for lifecycle completion.
- Removed unsupported duplicate helper descriptions from taxonomy optional visibility controls.
- Refined CPT and Taxonomy list rows to use WordPress-style hover links and inactive eye-off indicators; moved list controls beside the page title, made the settings drawer viewport-height, and sized tables to their visible columns.
- Matched status filters to compact `All | Active | Inactive` links with counts and removed the saved-list heading and divider.
- Kept the page-title controls routed through the escaping UI component renderers to satisfy the WordPress output-safety checks.
- Preserved every existing filter and synchronized hidden-column preferences with the table's repeated footer headings.
- Shrunk the list panel to its visible table width so hiding columns does not leave a blank side area.
- Placed CPT and Taxonomy controls directly beside the page title, added an icon-only CPT UI import control, and matched refresh/settings button heights.
- Portaled the settings drawer to the document viewport so it stays pinned across the full screen height; corrected WordPress registered-row action link spacing and button styles.
- Formatted the page-title refresh controls to the repository's strict WordPress PHP coding standards.
- Renamed the list settings drawer, kept the Name column fixed, added title-control tooltips, and aligned taxonomy list filters with CPT controls, including field group, count, and date range.
- Removed the status-filter capsule background and kept bulk actions plus the table frame visible when infinite loading is selected.
- Kept inactive eye-off indicators consistent when CPT and Taxonomy rows are refreshed and re-rendered.
- Added saved per-filter visibility controls to list settings, defaulting Taxonomies/Post Types and Status on; filter dropdowns now always use the searchable house menu, and date filters use a custom calendar picker.
- Reworked the CPT UI JSON import dialog into a full-width editor with line numbers, syntax validation, formatting, and a longer descriptive title; added custom pagination sizes from 1 to 500.
- Kept table rows fixed-height while revealing hover actions, increased heading readability, and aligned all list-table selection checkboxes.
- Moved list controls onto the gray canvas outside the table frame, matched toolbar and paging controls to field height, tightened status-count spacing, and kept hover actions from shifting rows.
- Moved status and filter controls outside the CPT/Taxonomy table panels with transparent backgrounds; added smart JSON editor indentation that continues the current indentation when Enter is pressed.
- Improved JSON Enter behavior around `{}` and `[]`: preserve the caret, continue the current indent, indent inside open containers, and place paired closing brackets on their own line.
- Refined date-range controls with a compact WPE-styled calendar and custom hour/minute/AM-PM picker, inline clear/reset icons, aligned controls, and no extra filter labels; moved CPT/Taxonomy title actions to the far right with design-system arrow tooltips and Refresh before Settings.
- Added visible Hour, Minute and Period headings plus selected-value scrolling to the custom time menus.
- Added Previous week, Previous month and Previous year presets to the shared date-range picker.
- Moved the table footer controls outside the table frame, tightened toolbar spacing, aligned selects and buttons to 40px, and top-aligned row selection checkboxes.
- Replaced pagination spinners with digit-only keyboard input and ArrowUp/ArrowDown page navigation.
- Disabled bulk controls until eligible rows are selected and limited action choices to lifecycle operations that apply to the visible selection, shared by CPT and Taxonomy lists.
- Updated browser audit selectors for the current Add New, Activate/Deactivate actions and expanded CPT UI import dialog title so acceptance tests follow the shipped interface.
- Synchronized browser row-action checks with the list's asynchronous busy state so follow-up actions cannot race a refreshed row.

- Added a persisted Show Default switch to both listings, restored footer bulk actions with applicable-operation checks, and matched shared header, search, toolbar and footer spacing.
- Added Duplicate actions that preserve the full CPT/Taxonomy definition while assigning collision-safe Copy names/keys and opening the new draft in its editor.
- Added taxonomy import access from the Taxonomy list and linked CPT taxonomy / taxonomy post-type cells with WPE count tooltips.
- Extended the linked taxonomy and post-type count tooltips to registered WordPress/theme/plugin rows as well as custom definitions.
- Reconciled the QA follow-up changelog with registered-row relationship links and the full-size governance state files; verify the combined source at its current exact head.
- Reformatted the taxonomy-link metadata builder to satisfy the strict WordPress coding standards gate.
- Added translator context to localized taxonomy and post-count tooltip labels reported by the PHP quality gate.
- Updated the shared date-range picker to show full month names and select a month/year from each calendar heading; fixed the time menu toggle, aligned row checkboxes with names, and made registered-row Trash hover red. Added a browser regression for the calendar and time-menu interactions.
- Reconciled the live README, compact checkpoint and runner record with PR #1685 head `249a795bf636c02455e3efa52ccb9156de494f71`; the previous head's Browser Accessibility cancellation is recorded for exact-head rerun.
- Corrected stale Browser E2E assumptions for the removed saved-list heading, default WordPress rows, active status labels, taxonomy Name-cell hover actions and current taxonomy column markers; fixed the row-action focus regression in taxonomy list navigation.
- Strengthened danger-link hover/focus color specificity for built-in CPT/Taxonomy rows and aligned row selection checkbox top padding with the Name cell.
- Added the missing shared lock explanation tooltip so the CPT and Taxonomy lock control explains its Trash/delete restriction and supports the existing keyboard-accessible WPE tooltip behavior.
- Reconciled the QA checkpoint, runner benchmark and README against exact-head workflow runs; no pending CI outcome is reported as passed.
- Replaced the remaining CPT/Taxonomy browser assumptions for legacy saved-list headings, empty messages, runtime-only table columns and Published/Draft wording with the current table selectors and Active status labels; kept accessibility checks focused on semantic labels and authored help rather than requiring filler descriptions for every field.
- Expanded the standalone date picker with the same month/year selector used by the range calendar, displayed selected range headings with full month names, fixed registered-row Trash hover specificity, and added browser coverage for direct month/year selection.
- Made the post-type provider registry safe when its extension filter returns the same instance it populated; added a focused unit regression.
- Updated a taxonomy tier browser assertion to check the current expert section headings instead of removed helper copy.
- Tightened browser selectors for typed support fields and month/year dropdowns, and made the Show Default pagination audit navigate to the page containing registered rows.
- Scoped that browser audit's first/last-page actions to the top pager so duplicate footer controls cannot make the selector ambiguous.
- Fixed Browser E2E selectors discovered on exact head `2c420e9b94ccfea1b7ad1550cbb03c0364dce711`: enable the hidden Revision column through table Settings before sorting, and select the calendar day independently of browser locale formatting.
- Closed the fixed-position table Settings drawer after enabling Revision in the browser audit, so the sortable-header click is not intercepted by the drawer.

- Scoped the standalone date filter browser assertion to its textbox because its label is intentionally shared with the settings visibility switch.
- Made the month/year selector browser assertions follow the calendar rerender after each selection, instead of reusing detached picker nodes.
- Changed the shared date and date-range input display to `DD/MM/YYYY`, kept ISO keys for filtering, matched picker backgrounds to standard fields, and sized the inputs to their displayed text.
- Updated both builder lists to label registered rows as Built-in, place WPEssential beside the toggle, and keep heading actions on the far right with clearer navigation icon sizing.
- Kept Taxonomy bulk action controls enabled when the current selection has no eligible operation; the existing inline feedback explains when an action or row selection is needed.
- Added an editor-sidebar Reset to Default action that reloads the saved entry state. Moved Editor preferences above Publishing and removed the right rail's nested scrollbar.
- Aligned the CPT/Taxonomy browser back-link selectors with the visible labels and scoped date-range day selection to the first displayed calendar month.
- Selected first visible matching day cells from the combined two-month date-range grid to keep the browser selector stable across picker rerenders.
