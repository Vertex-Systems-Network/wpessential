# 2026-12-07 — Issue #1688 Taxonomy New/Edit UX

- Remove the Taxonomy Find setting control and use the same persisted Essential/Advanced/Expert visibility behavior as the CPT editor.
- Move Linked post types immediately after the taxonomy key and use the shared searchable multi-select; retain external-key entry and save/import round-tripping.
- Place Wizard mode in the Add taxonomy header and reuse CPT's non-clickable timeline, completed-step checks, left navigation and right settings stage.
- Render Taxonomy and CPT descriptions as textareas and update editor/import serialization to read them correctly.
- Local engine check, TypeScript, JS/CSS/package lint, admin build, JSON validation and E2E spec syntax pass. PHP is unavailable locally. Browser E2E could not launch because the Playwright Chromium download returned HTTP 403; hosted exact-head CI is required before merge.
- Follow-up: fixed PHPCS escaping and multiline-array errors in the external post-type field; hosted PHP and taxonomy runtime jobs had stopped at source validation before runtime tests.
- Follow-up: compacted the resume checkpoint after Architecture Guards flagged it above the 16 KiB state limit; recorded the exact-head CI outcomes and next action.

- Opened draft PR #1688 at initial implementation head `a491eba86326dec26b0cdfa322d70bd28479e32a`; exact-head hosted CI must pass on the final branch head after state reconciliation.
