# 2026-12-08 — PR #1688 Taxonomy New/Edit UX follow-up

- Repository: `Vertex-Systems-Network/wpessential`. Main anchor: `a25fee7d4ca46993cfe339ef7ee448e6172d5960`.
# 2026-12-08 — PR #1688 Taxonomy New/Edit UX follow-up

- Repository: `Vertex-Systems-Network/wpessential`; branch `agent/taxonomy-new-edit-1688`; active draft PR #1688. Base main `a25fee7d4ca46993cfe339ef7ee448e6172d5960`; local starting head `1dca6b887b9f8bd3cbb1715130f39ad9568f451e`.
- Changes: Add taxonomy heading and Wizard switch share the top row; linked post types select fills its field and defaults to `post`; taxonomy option sections use CPT workspace width; Protection is an Unlocked/Locked select beside Status. Browser specs now open level-controlled sections instead of removed Find setting search.
- Shared UI approach: retain one CPT/Taxonomy workspace shell and common field/presentation components; keep each editor's option schema, validation and serialization surface-specific.
- Local checks: TypeScript, JS/CSS lint, admin build, changed E2E spec syntax and diff check pass. PHP/Composer are unavailable; local browser E2E cannot launch because the Playwright Chromium download returned HTTP 403.
- Pushed UI commit `1e3eb3ef2928b8a925c13df1ba3b2dc4874404cb` and test correction `e423cd2d0fb6d62b46e8939624b8ad6d2a8cf202`. A prior exact-head run exposed heading-order accessibility issues; added semantic level-three workspace headings and an assertion. Publish the correction, then inspect the fresh exact-head workflow matrix. PR remains draft.

## Recently completed dependency

PR #1685 exact head `9b26932aaced4e998a632dcbf43a47592c3b39b2` passed all 11 hosted workflows and merged as `4b776a11dbbe9b68e4ec4c486942c3f0de958a36`; RB-0155 is recorded as passed.
