# Site Kit accessibility verification (#1760)

The paired change exercises all five preferences and compares serious and critical WCAG findings across the entire demo page. Screenshots and axe JSON accompany each state. A clean comparison does not certify pre-existing markup. See #1627 and Pro #50. P-006 has independent evidence requirements.

# 2026-12-10 — CPT/Taxonomy shared editor history

PR #1688 completed the shared configuration-driven CPT/Taxonomy editor and its follow-up UX corrections. Historical browser failures and fixes remain in Git/PR history; old runs are not current evidence. Current project focus is Custom Code, followed by Admin Columns.

## 2026-12-14 — Custom Code importer merged; progress UI active

PR #1700 merged at `cc977f3678ef7c4ed6bda6cd83324aa1556b9d67`. Its exact source head `705f6c35c995e50e7bae15317356251708a01540` passed all eight required workflows: PHP Quality (PHPCS/PHPStan/PHPUnit, 392 tests, 13,012 assertions, 1 skipped), WordPress E2E, Architecture, Package, Compatibility, Governance, Changelog and CI Complete. The importer remains explicit, bounded and inert for PHP/unknown rows; no production data was imported and runtime still reads the legacy option.

Active branch: `implementation/custom-code-import-progress-ui-1659`, based on main `cc977f3678ef7c4ed6bda6cd83324aa1556b9d67`. The follow-up adds a read-only status endpoint and a capability-gated screen panel for preview, ten-row batches, pause/resume, source-drift restart and verification. Tests cover resumable status and preview-only browser state. PR #1701 opened at source head 17400d1b868ecd133436bf893c9e7a3a0da1a897. Governance and Changelog passed; Architecture Guards found active_pr must be a concrete #PR value. The metadata is corrected to #1701 and all exact-head checks must be rerun before merge. No runtime cutover, production import, cleanup or code execution.


## 2026-12-14 — CC-B UI merged; CC-C1 list API active

PR #1701 merged at `a2e9ff476c936102a8393f4944e32f1660a1a0b1`. Exact source head `4001bcf99086afb9beada307fbf73f5087c0730e` passed PHP Quality, Platform Compatibility, Architecture Guards, Distributable Package, Governance, Changelog, Browser E2E Accessibility, WordPress E2E Audit (58/58 on controlled retry) and CI Complete. Import remains user-triggered and runtime still reads the legacy option.

CC-C1 now adds a bounded, read-only list API over the scoped custom-code repository. It projects safe metadata only, supports status counts and pagination, and is nonce/capability protected. UI integration with the shared CPT table toolkit remains the next increment. No production import, source cutover or code execution.


# 2026-12-14 — Custom Code CC-C2 server-backed list

PR #1702 completed CC-C1 and merged at `a1baeb088b4256a6f97aca36f14d9a256e7a2b11` from exact source head `5b332ddc61b75bde255cf2711511506ef3b0530b`. Verified nine required workflows: Governance Gate 49282592918; Changelog 49282592907; PHP Quality Toolchain 49282592935; Architecture Guards 49282592909; Platform Compatibility Matrix 49282592965; Distributable Package 49282592948; CI Complete 49282592938; WordPress E2E Audit 49282592937; Browser E2E Accessibility 49282592925. PHP Quality passed 395 tests, 13,045 assertions, one skipped test. The read projection omits code, legacy source payload and raw targeting data.

CC-C2 connects the shared CPT table toolkit to that endpoint through a generic remote source, with saved column/filter preferences, global status counts, server paging, search, whitelisted sorting and read-only safe row rendering. Default columns and default filter visibility follow the owner requirements. The old editor/import remains reachable below the table. Pending in later increments: row/bulk actions, shared New/Edit screen, arbitrary priority range, device/Display On query filters, tag and author display data, shortcode copy action, revisions and broader code library. No runtime execution, cutover or production import.

Exact-head validation for the CC-C2 PR remains the merge gate. Continue from the server-backed shared list branch; do not describe the full module as complete.


## 2026-12-15 — Custom Code numeric Priority range follow-up

Main refreshed at `fe91f78a4f249035acf5d14467161e8a37ca7144`; PR #1703 merged after all nine exact-head workflows passed. PR #1704 adds opt-in bounded numeric range inputs to the shared list toolkit and maps Custom Code Priority to the existing `priority_min` / `priority_max` API. No data writes, runtime changes, cutover or PHP execution.

Local engine, typecheck, JS/CSS lint, admin build, package lint, E2E syntax and diff hygiene pass. Initial exact-head CI passed PHP, browser/accessibility, package and governance checks, but Architecture Guards failed because this checkpoint exceeded 16 KiB. Changelog synchronize also received a stale SHA from the branch force-update; a new changelog-bearing commit makes the next `before` SHA resolvable. Checkpoint is now 5.6 KiB. RB-0161 exact-head rerun remains required; merge only after all gates pass, then continue Admin Columns.


## 2026-12-16 — Integrated shared listing merged; lifecycle boundary inspected

PR #1713 merged at f9b14a261dcd5a394824ab7cd3df8c0dc048ed03 from d99f32dd7952108094bb6f8ddb7f297ece1edeb4 after all seven workflows passed (Architecture, Package, Governance, Changelog, CI Complete, Browser E2E, WordPress E2E). Columns/cell order, statuses, select/range/date controls and key-based sorting/filter mapping are configuration-owned. Runtime validation currently covers listing columns, not the separate source-owned controls. No visual parity certification.

Next integrated milestone: managed-table lifecycle and common editor. CustomCodeModule exposes only managed list/import routes; editing/execution remains SiteKitSnippets + legacy option. Do not wire managed row actions to the legacy AJAX route: storage identities and authority differ. Inspect repository transaction/optimistic-concurrency support, add module-owned revision-checked lifecycle commands behind nonce/capability/lock boundaries, then connect shared row/bulk UI. Activation/cutover requires a coherent single-source runtime and rollback; preserve inert PHP and imported rows. No lifecycle writes or runtime cutover have been implemented in this milestone.
