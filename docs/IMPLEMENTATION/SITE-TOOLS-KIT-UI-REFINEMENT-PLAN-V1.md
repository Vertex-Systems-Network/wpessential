# Site Tools Kit & Block Editor UI Refinement — V1

Status: **ACTIVE / implementation started**
Parent plan: [`BLOCK-EDITOR-PARITY-AND-SITE-TOOLS-KIT-V1.md`](./BLOCK-EDITOR-PARITY-AND-SITE-TOOLS-KIT-V1.md)
Work ID: `P5-M15`
Source: owner-provided UI findings (2026-11-29)
Related scope: WP3, WP4, WP5, WP6, WP7 and WP9

## Goal

Reconcile the Site Tools Kit and block-editor responsive controls so their settings, counts, device menus and component controls behave consistently. These are refinements to already-approved Site Tools Kit/Block Editor work, not a new module or design-only mock. Keep existing option keys and saved values compatible.

## Boundaries

- Preserve the Free plugin scope and canonical Site Tools Kit option/store.
- No Pro/Elementor feature work, content migration, production release, or P-006 promotion.
- Use existing WordPress media-library selection for viewport icons.
- Any request that needs new persisted runtime semantics must be implemented through the existing schema/store/compiler and its compatibility checks; do not ship a UI-only control that saves a value the renderer ignores.
- Keep responsive field menus driven by the same enabled breakpoint set in Site Tools Kit → Layout.
- Desktop only for this refinement; mobile layouts stay outside this work package.

## Findings and acceptance

| # | Finding | Audit against current source | Planned correction / acceptance |
|---|---|---|---|
| 1 | Add custom screen sizes and choose an icon from Media Library | Layout currently exposes only `SiteKitBreakpoints::ALL`; icons are hard-coded SVGs in `admin-ui/src/core/controls.ts`. The generic option tree can preserve simple custom records, but PHP responsive compilation and device config currently enumerate only fixed IDs. | Add named custom viewport rows with width, enable state, direction and Media Library icon; define collision-safe stable IDs; make Layout, Site Tools Kit responsive fields and block editor consume the same normalized viewport list; CSS/compiler must apply custom viewport values. Retain all built-in breakpoints and existing saved values. |
| 2 | Responsive-size dropdown opens below even when there is no room | `.wpec-devices__menu` is positioned only below its trigger (`top: calc(100% + 4px)`). | Measure available viewport space on open/resize; flip above when that has more space, keep the menu within the viewport, and preserve keyboard focus/ARIA state. |
| 3 | Separate custom global colours from Dark mode; limit colour actions to custom add/remove | `custom_colours` already has Add/Remove rows and optional light/dark values; fixed palette and Dark mode are separate schema groups, but the row-level editor combines light/dark entries. | Keep built-in palette as fixed fields, give custom colour rows a clear Light/Dark mode switch, and keep add/remove actions on custom rows only. Make Dark mode a distinct panel/state in the UI. |
| 4 | Show a per-breakpoint “1” badge when a responsive option is customized, and a total badge on the device dropdown | Responsive values are stored by device, but the device selector does not indicate per-device values or total customized values. | Show a small count on each device menu item for fields changed at that breakpoint; show the aggregate changed-device count on the trigger. Empty/default values do not count. Counts update immediately on edit, reset and breakpoint changes. |
| 5 | Allow each heading style to choose its own font family | The Typography panel has one global `font_heading`; Global Typography has separate H1–H6 typography controls with a Family picker, but the legacy heading-size rows are separate. | Preserve per-style family selection for Body, H1–H6 and named typography presets. Improve labels/grouping so the per-heading family controls are discoverable and not mistaken for one global family. |
| 6 | Provide unit choices for CSS length values, including font size and line height | Shared controls already support configured units; individual range fields may pass only a single unit or none and therefore render no unit selector. | Audit every length-valued range/dimension control. Show enabled Site Tools Kit units where the property accepts them, preserve unitless CSS properties, and ensure values round-trip without losing the unit. Cover font size, line height, spacing, border width/radius and dimensions. |
| 7 | Global Typography editor should expand in the page flow rather than overlap fields | Typography uses a flow popover, but nested picker panels and compact field containers can still overlap/clip. | Keep the editor in normal flow; remove absolute positioning/clipping from the typography editor and its nested controls; ensure the panel pushes subsequent fields down and stays within the Site Kit panel. |
| 8 | Add box-shadow control to Form Fields | The Forms section has no `field_shadow`; the global shadow control already exists elsewhere. | Add a form-field shadow control using the shared shadow editor and existing global shadow token/preset model; visible preview and saved value must agree. |
| 9 | Add per-screen options to Corners & Images | Radius, image zoom and border controls are mostly scalar; only image radius is currently responsive. | Add the shared device selector to each screen-appropriate size/radius/spacing property; keep non-responsive toggles and discrete choices global. Verify the same enabled viewport list is used. |
| 10 | Make removing a Custom Code snippet clear and direct | Removal is supported through a small “Remove on save” checkbox; it is easy to miss. | Add a visible row action that marks the existing checkbox, confirms pending removal in the row UI, and submits through the unchanged capability/nonce-protected save path. Preserve privileged/unsupported snippet safeguards. |
| 11 | Block editor responsive controls must match enabled Site Tools Kit breakpoints | The Site Kit bridge updates the shared device list, but block inspector consumers and field values need exact reconciliation with that list and responsive option badges. | Use the canonical enabled viewport list in every block responsive control, with a selector beside each responsive field and the custom viewport icon. Omit disabled breakpoints, preserve values for temporarily disabled sizes, and restore them if re-enabled. Per-device and aggregate badges must match Site Tools Kit behavior. |

## Implementation sequence

1. **P5-M15-A — Shared responsive selector**: custom breakpoint model/icon contract, adaptive menu placement, per-device and aggregate badges, and Site Kit ↔ block editor alignment. Resolve the custom-breakpoint runtime/compiler dependency before exposing a saveable custom size.
2. **P5-M15-B — Shared typography/units**: per-heading family discoverability, CSS-valid unit selectors, and in-flow typography editor layout.
3. **P5-M15-C — Component panels**: custom colour Light/Dark separation, Form Fields shadow, responsive Corners & Images fields, and clearer snippet removal action.
4. **P5-M15-D — Reconciliation**: targeted checks, responsive option compatibility review, README/plan/shared-state update, and exact-head CI before integration.

## Change budget and interfaces

- Expected files: `admin-ui/src/core/controls.ts`, `admin-ui/src/core/sitekit.ts`, `admin-ui/src/ui/_controls.scss`, relevant Site Tools Kit schema/compiler/breakpoint classes, and existing focused UI/unit/E2E specs if needed.
- Expected surfaces: shared responsive controls, Site Tools Kit Layout/Global Colors/Global Typography/Forms/Corners & Images/Custom Code, and block inspector responsive controls.
- No new dependency or database migration planned. Any new option leaf must retain safe defaults, pass the Site Tools Kit sanitizer, and compile with the same canonical breakpoint contract.
- Exact responsive counts are computed from stored per-device values, not from whether a control happens to be open or focused.

## Verification and Runner Benchmark

- Local checks: applicable formatter/typecheck/build and focused shared-control/schema/compiler checks, when available.
- CI: one exact-head runner batch for PHP quality, architecture/schema guards, package build, browser accessibility and WordPress E2E covering Site Kit and block inspector responsive breakpoints.
- Runner Benchmark: create a new `RB-####` entry before executing the exact-head workflows. Classify as merge-blocking `IMMEDIATE_REQUIRED`; expected runner time 25 minutes; deduplicate by exact source SHA, workflow set, WordPress/PHP matrix and responsive fixture. WP14 Issue #1627 / RB-0141 is deferred by owner until WP15 closes; preserve its identity for later.
- Do not claim WP15 complete until the exact head passes all required workflows and the custom breakpoint persistence/render path is verified.

## Status

- Audit and plan reconciliation: **COMPLETE**.
- Implementation: **SOURCE COMPLETE; EXACT-HEAD ACCEPTANCE IN PROGRESS** on PR #1628, head `15a3f59d5204b4de2864970a7a2652ea4983da64`. The responsive control/schema/sanitizer/compiler and block-editor paths implement findings 1–11. Head `9cdfcc1bfeac99387cdc329e61b995b10aac2f75` passed Governance, PHP Quality (PHPCS, PHPStan, PHPUnit and TypeScript typecheck), Architecture Guards, all three Platform Compatibility cells, Package, and Browser E2E. WordPress E2E reached 51/54: two assertions were stale after the Light/Dark switch and explicit Remove snippet action; one real issue showed responsive values were not refreshed when switching breakpoint. Those issues were fixed in `4ddd990`. Head `8e9263d` added runtime E2E coverage for custom viewport persistence, Media Library icon selection, responsive CSS compilation, and Gutenberg breakpoint picker/badge parity. Exact-head RB-0142 is running; do not close WP15 until all required gates pass. WP14 Issue #1627 / RB-0141 stays pending by owner instruction.
- WP14 is explicitly **PENDING by owner instruction**; GitHub Issue #1627 and runner RB-0141 remain linked in the roadmap, queue and runner registry. Resume WP14 after WP15 closeout.
