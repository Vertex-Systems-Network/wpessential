# CPT/Taxonomy editor usability refinement (#1682)

- Scroll and focus the validation report after explicit validation or blocked save; add an accessible top-right dismiss control and flat chevron disclosure.
- Anchor sidebar help tooltips to their trigger with a directional arrow, keyboard support and viewport positioning.
- Separate content, navigation and editor settings into individual grid cards; move section counts into sticky vertical navigation and replace Wizard step chips with a sidebar timeline.
- Add field-specific accessible descriptions for identity, supports, labels, permissions, visibility, REST and associations.
- Highlight added, removed and changed revision settings with selected/current values; keep complete snapshots and restore guards.
- Make incremental changelog updates mandatory for every change, including follow-up fixes within an open PR; preserve released entries.
- Update desktop/narrow navigation, Wizard and history browser assertions. Exact-head CI pending; no backend semantics or production operations changed.
