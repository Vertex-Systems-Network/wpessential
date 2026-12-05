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
