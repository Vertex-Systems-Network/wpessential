# Block Editor Parity & Site Tools Kit — V1 plan

Status: **APPROVED / ACTIVE** (`GOV-OWNER-CONSENT-002`, owner request 2026-11-26)
Decision: ADR-0239
Repos: Free `wpessential`, Pro `wpessential-pro`, theme `hi-wpessential`
Work ID root: `P5-M14`

## Rules every AI agent must follow

1. **One source of truth.** Global defaults (colours, typography, spacing, units, breakpoints, buttons, forms…) live in Site Tools Kit options. Blocks, Elementor widgets and the Customizer read them. A block stores **only values the user changed**; empty = inherit kit (Elementor behaviour). Never hard-code a default inside a block.
2. **Editor = frontend.** Every block must render in the editor with the same CSS and markup as the frontend (`block.json` `editorStyle` = `style`, ServerSideRender or the shared view; `add_editor_style()` for theme CSS, kit CSS variables printed into the editor iframe).
3. **Shared controls only.** Inspector panels use the shared control library (`admin-ui` / block controls): Responsive wrapper, Unit picker, Colour/Typography global picker, custom Dropdown. No native `<select>` (`SelectControl`) in new UI; use the house `Dropdown` (keyboard, ARIA listbox, search).
4. **Three tabs.** Every WPEssential block inspector = `Content | Style | Advanced` tabs (shared `InspectorTabs` component). Block-specific content panel title is "Content", not the block name.
5. **Responsive per field.** A responsive field shows one device dropdown button (icon + tooltip "Desktop · 1920px"). Only **enabled** breakpoints appear. Never render a separate chunk of fields per breakpoint.
6. **Accessibility & W3C.** Valid HTML (no duplicate ids, landmark order, alt, labels), WCAG 2.2 AA contrast, focus visible, reduced motion. CI must run an HTML/a11y check (axe) on demo pages.
7. **Customizer ↔ Site Tools Kit** use the same option keys; changing one shows in the other. Never add a Customizer setting with its own option key.
8. Theme classes keep the `wpe-` prefix; plugin code keeps Free/Pro boundaries (Free must not call Pro).
9. Each WP below ships in its own PR with tests; update CHECKPOINT.md + this file's status column.

## Current execution handoff (2026-11-29)

WP5 #1596, WP6 #1598, bounded browser-language WP7 #1600, WP8 #1603, WP9 #1608 and WP13 #1611 are merged. WP13 source `cd877606` merged as `11456b5f`; exact-head workflows passed 8/8, including WordPress E2E `46248920175` (50/50), Browser E2E Accessibility `46248920189`, and CI Complete `46248920149`. Its block examples use the existing `element.json`-based PHP/client registration path; no `block.json` conversion. Language-switcher pattern preview width is 360px. Issue #1610 is closed and post-merge closeout #1613 merged as `7c8765f6`. WP10 #1612 / PR #1614 is complete and merged as `3eb3db93`; paired repaired-theme E2E and all 8/8 exact-head workflows passed. No production import, full-product certification or release.

## Work packages

| WP | Owner request | Scope | Repo | Status |
|---|---|---|---|---|
| WP1 | 7 | Move Site Kit from Pro to **Free**, rename **Site Tools Kit**; Pro keeps premium extras (code inserter extras, Elementor sync) via filter | Free, Pro | MIGRATION MERGED (premium extension boundary pending) |
| WP2 | 15 | House `Dropdown` component (React + vanilla for admin screens); replace `<select>` in Site Tools Kit, field UI, block inspector | Free | PARTIAL (PHP/vanilla screens; React screens Demos/Modules still native — follow-up) |
| WP3 | 10 | Breakpoints list in Layout (320…1920, enable/disable, edit px); `ResponsiveControl` device dropdown with icons/tooltips; used by kit and blocks | Free | BUILT-IN KIT BREAKPOINTS MERGED; custom sizes/media icons, adaptive menu placement, customized-value badges and exact block-inspector alignment are active follow-up P5-M15 — see `SITE-TOOLS-KIT-UI-REFINEMENT-PLAN-V1.md` |
| WP4 | 4 | Units setting: multi-select allowed units (px, %, em, rem, vh, vw, vmin, vmax, ch, fr) + custom units with `1 X = n <base>`; `UnitControl` shows only enabled units; compiler converts custom → `calc(n * base)` | Free | KIT UNIT REGISTRY MERGED; per-property unit picker coverage across Site Tools Kit and blocks is active follow-up P5-M15 |
| WP5 | 9 | Global colours / dark colours / typography: repeater "Add custom" with name + slug; exposed as CSS vars + `theme.json` palette/fontSizes + global picker in blocks/Elementor | Free | MERGED — #1596; 42/42 Free, 49/49 paired. Custom colour row mode separation and heading-family discoverability are active UI refinements P5-M15 |
| WP6 | 13 | Expand groups: images, forms (labels, inputs, focus, placeholder, errors), buttons (states, sizes, variants), background, links (states, underline), shadows (named presets) — every sub-element + full CSS props | Free | MERGED — #1598; 44/44 E2E. Form-field shadow and responsive Corners & Images coverage are active refinement P5-M15 |
| WP7 | 12 | Custom code: repeater of snippets — language (CSS, SCSS-lite, JS, HTML, PHP-off-by-default), location (head, body open, footer, before/after content, admin, login), conditions (all/front/page ids), priority, enable | Free only | Existing bounded browser-language implementation #1600 is moving to the independent Custom Code module. All planned editor, workflow and AI-Native features remain Free. See `CUSTOM-CODE-MODULE-AI-NATIVE-PLAN-V1.md`. PHP execution remains excluded pending a dedicated security decision. |
| WP8 | 14 | Customizer panels generated from the same schema/option keys | Free | MERGED — #1603; exact-head 8/8 workflows, paired WordPress E2E 48/48 and packaged browser/accessibility pass; guarded handoffs; unsupported legacy responsive formats preserved/deferred |
| WP9 | 1, 3 | `InspectorTabs` + "Reset to default" toolbar button (clears attributes to block.json defaults/example) on every block | Free | MERGED — #1608 / #1607, source `183abc9e` merged as `f3d873e8`; exact-head 8/8 workflows, WordPress E2E 49/49, packaged browser/accessibility PASS. Next: WP10/WP12 |
| WP10 | 8 | Blocks/demos inherit kit: strip per-block defaults from demo content; block CSS uses kit vars | Free, theme | MERGED — Free #1614 / #1612 as `3eb3db93`; theme repair #135 as `e30e215d`; exact-head 8/8 Free workflows, paired actual-demo WordPress E2E and theme CI PASS. Removed 1,075 exact schema defaults; responsive button padding inherits `btn_padding` with fallback. Next: WP12 |
| WP11 | 2 | Page/post meta "Content width": Default (Kit) / Custom (value + unit) | Free | MERGED — issue #1623 / PR #1624 as `69c2fd22`; exact head `45f56ea7` passed 8/8 workflows, WordPress E2E 54/54 and Browser E2E PASS. Validated REST metadata, editor/frontend application, and Default (Kit) reset. Docs closeout #1625 / PR #1626 merged as `c7220abf`. |
| WP12 | 5 | Editor parity: editor styles, kit vars in iframe, theme.json alignment, patterns render identically | Free, theme | MERGED — #1618 / #1619, source merges `ddd01b92` / `47f61287`; both exact heads passed 4/4 workflows, WordPress E2E 53/53 each, Browser E2E PASS. Actual `wpessential/blog-hero` pattern matched editor/frontend styles at equal viewport. Theme issue #136 closed with no code change. Docs closeout #1620 / PR #1622 merged. WP11 followed and is complete. |
| WP13 | 6 | Block inserter previews: `example` in every enabled Free Kit block registration + pattern viewport width | Free | MERGED — #1611 / #1610, source `cd877606` merged as `11456b5f`; 8/8 workflows and WordPress E2E 50/50; docs closeout #1613 merged `7c8765f6`. Examples derive from `element.json`; language pattern width 360px |
| WP14 | 11 | A11y preferences (skip link, focus ring, reduced motion, link underline, contrast mode) + W3C/axe CI on demo pages | Free | PENDING by owner instruction after WP15 closeout — Issue #1627 / RB-0141 retained as references; resume implementation and exact-head CI only when the owner directs. |
| WP15 | Owner UI findings 1–11 | Site Tools Kit and block editor responsive menus, counters, custom viewport icon selection, typography/unit controls, component responsive settings, and snippet removal UX | Free | COMPLETE — PR #1628 merged as `2f9e5377`; exact head `23e61599` passed all 8 required workflows, including WordPress E2E 55/55. See `SITE-TOOLS-KIT-UI-REFINEMENT-PLAN-V1.md`. |

Order: WP1 → WP2 → WP3/WP4 → WP5/WP6/WP7 → WP8 → WP9 → WP13 → WP10/WP12 → WP11 → WP15 → WP14 (pending owner deferral).

## WP7 SCSS-lite V1 boundary

SCSS-lite is a dependency-free subset: up to 32 unique literal variables declared before flat selector rules, with variable substitution in property values. Source limit 64 KiB; up to 128 rules and 128 declarations per rule. Unsupported syntax (including nesting, imports, mixins, interpolation and undefined variables) is rejected; no external compilation, file access or network fetch. Original source is retained and compilation is checked at save and render. Full Sass is not claimed. PHP execution remains excluded from Free.

## WP7 PHP security boundary (open)

WP7 lists PHP as Pro-only and off by default, but ADR-0239 supersedes only ADR-0232 decision 1; it does not supersede ADR-0004 or ADR-0193. ADR-0004 requires a separately accepted developer-mode ADR and threat model before implementing user-entered server code; ADR-0193 routes server code through the reviewed Extension SDK/plugin path and prohibits PHP/eval. Therefore Free rejects new PHP/unknown-language rows, preserves existing opaque rows even on privileged saves, excludes them from UI editing and runtime selection. No PHP executor or premium execution claim is introduced. Pro compatibility and entitlement gates are necessary but not sufficient. A dedicated ADR and recovery/security evidence must resolve the conflict before any Pro executor is considered. #1601 tracks this separately (planning only). Bounded browser-language WP7 is integrated; do not claim PHP feature completion. WP8 does not depend on PHP execution.

## WP8 current integration boundary

WP8 #1603 exact head `f576430b` merged as `6762227d` after all eight workflows passed. WordPress paired E2E run `46235385537` passed 48/48 against the reconciled theme source `4503cf05`; packaged browser/accessibility run `46235385524` passed. The companion theme PR #129 passed its exact-head CI (`46234828134`) and merged as `bdd873a0`. Local `composer gate:local` passed on the matching source tree: 352 tests, 5,552 assertions, 1 skipped.

The merged bounded scope includes native scalar, responsive, composite and state controls using the canonical option path; explicit capability/nonce-gated reviewed palette/scalar/font transfers; exact canonical readback; reset ownership; module-off legacy fallback; and the versioned breakpoint/menu handshake. Existing legacy theme mods and canonical conflicts are preserved. The smallest-phone slot keeps 320 and 360 representations independent. Legacy responsive transfer remains disabled where numeric device aliases and dependent responsive values cannot be represented losslessly; preserve those raw values for the theme. This is a bounded WP8 integration, not full legacy parity or release certification.

## Acceptance (per WP)

- Unit tests for schema/compiler changes; Playwright screenshot of editor vs frontend for WP12; axe = 0 serious issues for WP14.
- No overflow 320–1920 (existing `rs.mjs`).
- Existing options keep working (migration maps old Pro Site Kit option keys unchanged — keys are not renamed).

## Runner Benchmark impact

Low: PHP unit + JS build per WP; WP12/WP14 add one Playground Playwright job (~5 min).

## Rollback

Each WP is an isolated PR; revert the PR. WP1 keeps option keys, so reverting restores the Pro module without data loss.

### WP8 consolidated local-cache candidate

The active font-reference guard candidate `18637d86` is the base. Local-to-local Google handoff is eligible only when all winning family metadata and existing upload files validate; transfer reuses the existing files, preserves the original theme cache and delivery mode, and confirms canonical metadata readback before claiming ownership. Missing, malformed, remote and conflicting cache entries remain legacy-owned. Breakpoint ownership remains deferred where dependent legacy responsive values cannot be represented losslessly; the independent smallest-phone slot removes the earlier 320/360 collision, the read-only review and explicit preview arbitration remain in place. No final CI or full parity claim is made here.

### WP8 canonical breakpoint bridge candidate

Free `b00694a3` passed all eight workflows, including native preview/save and local-cache regression. The new paired candidate adds a separately versioned, explicit breakpoint handoff. A frozen phone-key mapping retains both 560/480 and 360/320 legacy numeric device identities; the original responsive theme data is not rewritten. The companion theme consumes canonical widths, enabled states and media order in CSS and Customizer controls. Canonical conflicting selections or incompatible existing canonical responsive values defer transfer. Legacy responsive field values still owned by the theme remain in its original store, rather than being silently converted across different selectors, units or compiler semantics. Standalone theme fallback remains available. Fresh exact-head paired verification required; no release or complete legacy-field parity claim.

### WP8 bounded responsive menu ownership

Companion candidate `dc7a8f4f` failed strict WPCS on seven array alignment warnings, not a runtime assertion. The successor `0036bf9c` aligns the localization array and adds a separate responsive handoff handshake for menu size/gap. Free can transfer complete pixel-range trees through the frozen device mapping only after confirmed breakpoint ownership; unknown device keys, out-of-range values, incompatible units, conflicting aliases and differing canonical values defer transfer. Original theme data is retained; standalone fallback remains. Other legacy fields with different compiler semantics remain outside this bounded transfer. Fresh paired CI required.
