# CPT editor layout refinements

- Tighten the CPT and Taxonomy title rows and Built-in control, refine date picker controls, and align edit actions with page titles.
- Rework CPT editor fields into 50/50 label and control rows, keep CPT tabs horizontal in one scrollable line, and keep Supports as plain three-column checkboxes.
- Restore CPT Behavior controls as switches with paired descriptions in 50/50 rows; add descriptions to fields that had none, move character counts above controls, and add field spacing and bottom dividers.
- Remove the redundant Other options heading and update the editor browser assertions for the corrected field and control presentation.
- Preserve the range picker across grid rerenders by checking the click's original event path, keep the selected month anchored, and assert the end date remains available after the start-date click.
- Align CPT browser assertions with Behavior switches, Supports checkboxes, horizontal renamed tabs and removal of the All sections tab, including wizard and advanced support controls.
- Record the published screenshot correction, passing local Node/build checks, and the need for exact-head hosted verification after checkpoint reconciliation.
- Synchronize the complete progress and runner metadata in the published tree and rerun the required gates after the Governance diff-hygiene failure.
- Fix CPT tab wrapping at the navigation selector's effective specificity and scope the removed heading to CPT; preserve Taxonomy's vertical tabs and heading, as covered by both builder specs.
- Rerun local engine, type, JS/CSS/package lint, build, E2E syntax and diff checks; publish for fresh exact-head hosted Browser and WordPress verification.
- Keep CPT navigation sticky and edge-to-edge with prev/next angle controls, horizontal paging, and first-section-only initial visibility; place each Behavior switch opposite its label and description in equal columns.
- Align option field rows and apply the shared 40px WPEssential admin page gutters, full-bleed topbar, and zero WordPress content left padding.
- Add browser assertions for initial active/hidden tabs, horizontal arrow paging, switch-description pairing, sticky navigation, and the shared admin frame.
- Refine switch dimensions, animation and keyboard focus styling for clearer control affordance.
- Render CPT taxonomy associations as plain three-column native checkboxes without per-option help text.
- Keep new CPT keys manually editable while generating WordPress-style hyphenated keys and collision suffixes from registered post type keys.
- Complete the CPT label editor with the core `name` and `singular_name` keys, per-field Reset/Generate controls, and a Labels-tab Reset; remove the visible generated-state row.
- Put a proper left-side angle arrow on each collapsible section and keep the Labels Reset action hidden until that section is open; tighten the label-to-description spacing.
- Show the default icon as selected, provide every Dashicon shipped with the active WordPress version, and add a media icon preview; rename the CPT and Taxonomy list filter to “All”.
- Fix the core Dashicons stylesheet path so PHPStan can analyze the icon registry without relying on the bootstrap-only `WPINC` constant.
- Add advisory character targets for names and editable labels, move the Labels reset ahead of the option badge, and apply the danger style to both reset controls.
- Normalize spacing between CPT option labels and help, remove final-row dividers, align Notes in the Supports grid, and add a right-aligned custom support action with a saved optional description and danger Remove styling.
- Keep per-field Reset available with automatic generation off so a label can return to its WordPress default.
- Keep the Supports badge synchronized with added, removed, and visible support choices, and cover saved descriptions, counters, reset order, and row dividers in the browser spec.

- Place the add-support form immediately after the last checkbox in the Supports grid. Select the native post Dashicon by default and show the Media Library image preview beside the field, with the action underneath.
- Group REST namespace under REST API Controllers and the three rewrite switches under Permalink. Installed PHP integrations can register controller IDs through `wpessential_post_type_rest_controllers` (provider map and slot name) and route callback IDs through `wpessential_post_type_rest_route_callbacks` (provider map). Route callbacks receive the registered `WP_Post_Type` and `WP_REST_Server`.
- Add readable capability labels, native mapping defaults, optional name overrides, and role or individual user assignments scoped to the current CPT. Assigned per-post actions still pass WordPress object checks. Standalone PHP export rejects configurations with site-local assignments or registered route callbacks.
- Align section padding, restore the Description divider, place Protection beside Status, and move Wizard mode with anchored help into the CPT editor heading.
- Restore the CPT title to the top of the left column and place Protection help below the select.
- Simplify Capability map to readable labels, right-aligned override switches and mapping inputs. Preserve role and user assignments already stored in definitions when saving through the simplified editor.

- Restore the editor title and Wizard help above the left settings card. Restore plain capability-name fields with lowercase and underscore normalization, and add role and user mapping repeaters backed by the existing CPT access rules.
- Add Custom choices to the four REST provider selectors. Typed PHP names resolve against the relevant installed controller or named callback registry.
- Remove the CPT Wizard description and help icon, and align the switch at the right edge of the heading.
- Use the shared dropdown for capability assignment subjects and an opt-in searchable multiselect with removable selections for mapped capabilities. Keep a single divider between the role and user groups.
- Keep the multiselect open when removing a selected capability so filtering and selection can continue.
