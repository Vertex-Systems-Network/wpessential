# CPT/Taxonomy editor usability refinement (#1682)

- Scroll and focus the validation report after explicit validation or blocked save; add an accessible top-right dismiss control and flat chevron disclosure.
- Anchor sidebar help tooltips to their trigger with a directional arrow, keyboard support and viewport positioning.
- Separate content, navigation and editor settings into individual grid cards; move section counts into sticky vertical navigation and replace Wizard step chips with a sidebar timeline.
- Add field-specific accessible descriptions for identity, supports, labels, permissions, visibility, REST and associations.
- Highlight added, removed and changed revision settings with selected/current values; keep complete snapshots and restore guards.
- Make incremental changelog updates mandatory for every change, including follow-up fixes within an open PR; preserve released entries.
- Update desktop/narrow navigation, Wizard and history browser assertions. Exact-head CI pending; no backend semantics or production operations changed.

- Add incremental CI enforcement on PR synchronization and a smoke regression for an undocumented versus documented small fix; reviewers still verify semantic completeness.
- Associate existing field descriptions with their controls, close associated Taxonomy diagnostics with the report, ensure hidden level navigation stays hidden, and extend paired validation focus/dismiss and sticky rail tests.

- Reconcile the accepted REST policy merge and record issue #1682, PR #1683, RB-0153 and pending sibling CI in README, queue and compact resume state.

- Reclassify sidebar controls into Publishing (status, primary save, secondary validation/cancel, protection), Editor preferences (settings level and Wizard), Sections/Timeline, Revision & activity (separate created/updated author rows and history), and Export & tools. Keep export independent of visibility level; hide the tools card if its route is absent. Add paired structural, ordering, unsaved-state and accessibility assertions; compact controls and suppress duplicate lock help.

- Fix strict TypeScript tuple inference for the separate created/updated activity rows (TS2322 in Architecture Guards 47184945211); retain the distinct bylines and all sidebar groups.

- Reconcile the accepted adaptive-label branch into the editor UX branch, preserving generated/default/explicit label states, server policy and both sets of tests. Record accepted #1680 and pending #1681 in the development checkpoint and queue.

- Reconcile the merged CPT UI import branch, add a paired browser audit that every non-radio CPT and Taxonomy setting control has a meaningful accessible description, and prepare context-specific CPT meta-box provider copy while preserving the Taxonomy provider description.

- Scope the description audit to actual definition settings, exclude search and action controls, and add explicit descriptions for linked post-type associations and the CPT UI taxonomy JSON input after the packaged browser audit exposed those missing or non-option cases.


#### Exact-head CI follow-up

- Make the scrollable taxonomy diagnostics code panels keyboard-focusable so Axe can verify them without suppressing the accessibility rule.
- Assert taxonomy label state descriptions as a token and verify all referenced description IDs resolve, allowing the additional field-specific help text.
- Exclude Essential/Expert editor-level radio preferences from persisted definition-value comparisons; those are local authoring preferences, not saved definition data.


#### Exact-head paired Free + Pro audit follow-up

- Compare client-exposed Free block examples against the server registry as a subset, because the paired Pro plugin can add server registrations under the shared namespace.

- Correct the E2E whitespace-token regex escaping in the `aria-describedby` assertion.
