# CPT and Taxonomy editor workspace

- Move lifecycle, action buttons, lock, levels and Wizard mode into a responsive sticky editor sidebar.
- Mark required fields with the shared UI danger token and add section tabs with level-aware option counts while preserving the canonical form, validation, and saved values.

- Use native settings-level radios, keyboard/hover help and the concise Status label; display the current saved revision without inventing missing history.

- Export the saved CPT or Taxonomy revision as native PHP registration code in a read-only dialog with clipboard copy and portability warnings.

- Highlight generated PHP in a selectable read-only preview, with a plain-text mode and unchanged clipboard content. Add an explicit single-recipient email form using the same authorized saved-revision export; report acceptance by the WordPress mail service, not delivery.

- Display persisted creation and update timestamps in site-local date/time format. Historical snapshots and actor identity are not inferred from the current row.

## Regression and accessibility fixes
- Scope Editor support and revision assertions to their distinct accessible controls so the new sidebar and section navigation do not collide with existing labels.
- Exercise the actual section navigation when editing REST settings after a search, retaining validation, persistence, diagnostics and accessibility coverage.
- Keep the highlighted PHP and plain-text copy paths equivalent; validate email recipient and saved revision, and send plain-text code through WordPress mail without accepting client-provided PHP.
- Correct TypeScript hidden-state typing and PHP timestamp formatting; the current saved revision and real persisted timestamps remain separately available.
