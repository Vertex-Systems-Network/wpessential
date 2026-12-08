# 2026-12-08 — PR #1688 Taxonomy New/Edit UX follow-up

- Repository: `Vertex-Systems-Network/wpessential`. Main anchor: `a25fee7d4ca46993cfe339ef7ee448e6172d5960`.
# 2026-12-08 — PR #1688 Taxonomy New/Edit UX follow-up

- Repository: `Vertex-Systems-Network/wpessential`; branch `agent/taxonomy-new-edit-1688`; active draft PR #1688. Base main `a25fee7d4ca46993cfe339ef7ee448e6172d5960`; local starting head `1dca6b887b9f8bd3cbb1715130f39ad9568f451e`.
- Changes: Add taxonomy heading and Wizard switch share the top row; linked post types select fills its field and defaults to `post`; taxonomy option sections use CPT workspace width; Protection is an Unlocked/Locked select beside Status. Browser specs now open level-controlled sections instead of removed Find setting search.
- Shared UI approach: retain one CPT/Taxonomy workspace shell and common field/presentation components; keep each editor's option schema, validation and serialization surface-specific.
- Local checks: TypeScript, JS/CSS lint, admin build, changed E2E spec syntax and diff check pass. PHP/Composer are unavailable; local browser E2E cannot launch because the Playwright Chromium download returned HTTP 403.
- Pushed UI commit `1e3eb3ef2928b8a925c13df1ba3b2dc4874404cb`, test correction `e423cd2d0fb6d62b46e8939624b8ad6d2a8cf202`, and semantic heading correction `103d7822bd2f786dad45253fdd7303b6cf3c7c0a`. Fresh hosted workflow matrix is running on the latest source. Inspect all results and repair feature-related failures before merge; PR remains draft.

## Recently completed dependency

PR #1685 exact head `9b26932aaced4e998a632dcbf43a47592c3b39b2` passed all 11 hosted workflows and merged as `4b776a11dbbe9b68e4ec4c486942c3f0de958a36`; RB-0155 is recorded as passed.
- User clarified Taxonomy New/Edit must use the actual shared CPT screen, not more Taxonomy-specific styling. Added `BuilderEditorScreen` and routed both controllers through the same frame API; Taxonomy Visibility uses the shared CPT behavior row transformation/layout, while Taxonomy controls and save schema remain module-specific. Admin build and diff check pass. Local browser runner reaches WordPress Playground but this environment lacks the Playwright Chromium binary. New source needs publishing and exact-head CI review; PR remains draft.
- Exact-head PHP Quality found PHPCS escaping errors on two fixed HTML strings returned by the shared renderer. Added safe-markup annotations; also wrapped the renderer's long markup expressions. Push this correction and rerun all workflows.
- User clarified the goal is a configuration-driven shared CPT editor, not only a shared frame. Expanded `BuilderEditorScreen::render()` to receive Basics field arrays, option-section arrays, publishing fields and action arrays; the same component renders both editors' common controls and frame. Complex module-specific controls remain callback slots to preserve save/validation behavior. Removed duplicate basic field helpers and added shared-frame assertions to both CPT and Taxonomy browser specs. Build and syntax checks pass; publish this follow-up and inspect exact-head CI.
- The new configuration-driven hosted PHPCS run found formatting violations in inline associative field arrays and callback declarations plus one fixed taxonomy wrapper output. Reformatted the CPT/Taxonomy schemas to WordPress multiline style and annotated the escaped wrapper. Push and rerun PHPCS/PHPStan/runtime/browser suites.
