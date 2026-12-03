# 2026-11-30 — WP15 exact-head validation in progress

- Draft PR #1628 implements all 11 Site Tools Kit and block editor UI findings. Head `b9e1b3a90d5433448a7d7f633b1a5f4d5daf7b27` passed PHP Quality, Governance, Platform Compatibility (3 cells), and Distributable Package; Architecture Guards exposed compact-state contract defects, with all source quality checks passing.
- Compact state was corrected and older evidence archived. Repaired head `56870630176c1bd1d73a9b29f025e9ce7bc70a11` passed its gates after the compact-state repair. Next exact head `9cdfcc1bfeac99387cdc329e61b995b10aac2f75` passed Governance, PHP Quality, Architecture, Compatibility, Package and Browser E2E; WordPress E2E `46360480304` failed 3/54. Two failures were stale tests for the new Light/Dark and Remove snippet controls; the third exposed a real responsive value refresh defect on breakpoint switching. Added device-change field refresh and updated assertions; fresh exact-head RB-0142 pending. WP14 #1627 / RB-0141 stays pending per owner instruction.

Earlier verified checkpoint history is preserved in `docs/CHECKPOINT-ARCHIVE/LAST-CHECKPOINT-2026-11-29-pre-wp15.md` and prior archives.


# 2026-11-30 — WP15 custom viewport acceptance batch

- Updated Draft PR #1628 to head `15a3f59d5204b4de2864970a7a2652ea4983da64` with a focused WordPress E2E covering custom viewport persistence, WordPress Media Library icon selection, responsive CSS compilation, and Gutenberg breakpoint selector/badge parity.
- Exact-head RB-0142 workflows are running on this source head. The previous exact head `4ddd990f0003b7bde61c359f52367c0dac4cd1f8` had five required gates pass while WordPress E2E and Browser E2E were still running; the new commit supersedes that batch.
- Local checks: `node --check tests/e2e/specs/wp-env/modules.spec.mjs` and `git diff --check` passed. WP14 Issue #1627 / RB-0141 remains pending by owner instruction.

- A large documentation payload was truncated during the first Git contents transfer; the complete README and Runner Benchmark are restored and verified in commit `15a3f59d5204b4de2864970a7a2652ea4983da64`. That repair commit is now the exact-head validation candidate.


# 2026-11-30 — WP15 E2E failure repair

- Exact head `f270dafcfed970c0f3c9c68a13c9d8853b5c3e36`: Governance, PHP Quality, Architecture Guards, Platform Compatibility, Distributable Package, and Browser E2E passed. WordPress E2E failed two cases. The new viewport row constructed a Media control without rendering its initial state; the Customizer range unit selector caused narrow sidebar overflow.
- Fix staged: refresh each newly constructed viewport media control immediately, and allow range sliders/value boxes to shrink within the fixed Customizer sidebar. Added an assertion that the selected Media Library URL is actually stored before checking its preview. Local `node --check tests/e2e/specs/wp-env/modules.spec.mjs` and `git diff --check` pass. Fresh exact-head RB-0142 required. WP14 #1627 / RB-0141 remains pending by owner instruction.


# 2026-11-30 — WP15 dropdown and persistence-test repair

- Exact head `4bc99127e02ee66fae4e5bbbfafd85f83379cafb` passed Governance, PHP Quality, Architecture, Platform Compatibility, Package, and Browser E2E. WordPress E2E confirmed the new Media Library icon renders but timed out waiting for a page `load` after save; assert persisted option state instead. The Customizer responsive dropdown still aligned against the whole window, escaped the sidebar clip bounds, and caused horizontal scroll.
- Fix staged: `deviceSwitch()` now computes the nearest clipping ancestor bounds for horizontal/vertical placement and constrains menu width; the custom viewport test waits on persisted option/CSS state instead of assuming navigation. Media control initialization and Customizer range sizing fixes remain included. `node --check` and `git diff --check` passed; fresh exact-head RB-0142 required. WP14 stays pending.


# 2026-11-30 — WP15 block inspector fixture correction

- Exact head `680db914bd47f7c62ef60f0076ab6208d6a8d0b9` passed Governance, PHP Quality, Architecture, Platform Compatibility, Distributable Package, and Browser E2E. WordPress E2E showed the Gutenberg picker is rendered only for a selected block responsive field; the acceptance test incorrectly queried it globally. The test now creates/selects `wpessential/container`, opens its Layout inspector, and checks the custom viewport icon, selection and customized count.
- The Customizer sidebar geometry assertion also remained failing; clip-ancestor dropdown placement is included in this head and must be evaluated by the next exact-head batch. `node --check` and `git diff --check` pass. WP14 remains pending.


# 2026-11-30 — WP15 inspector selector correction

- Exact head `9eb1071a90f2dfcb831c9ed976d758c8aa22c0f4` passed Governance, PHP Quality, Platform Compatibility, Architecture Guards, Distributable Package, and Browser E2E. WordPress E2E passed 54/55, including the Customizer geometry case; the one failure was the new custom viewport test looking for a nonexistent `Layout` tab. The editor places its Layout panel inside the `Style` tab, so the test now selects Style before locating the responsive field.
- The complete `runner-benchmark.json` was restored and Governance passed on this head. Run fresh exact-head RB-0142 after the selector correction; keep WP14 #1627 / RB-0141 pending.


# 2026-11-30 — WP15 Customizer width containment

- Exact head `9ec2bd2ffa25c08b7c128ac14e1bcbaa82e61e59` passed Governance, PHP Quality, Compatibility, Architecture, Package and Browser E2E. The custom viewport acceptance passed, but WordPress E2E again failed the Customizer geometry assertion. Its screenshot shows Typography controls shifted/clipped on the left of the fixed-width sidebar; the failure is intermittent, as the prior exact head passed that case.
- The shared `.wpe-sitekit-customizer` wrapper now has `width/max-width:100%`, `min-width:0`, and clipped horizontal overflow, so child control widths cannot expand the native sidebar. Run a fresh exact-head RB-0142 and confirm the full 55/55 suite. WP14 #1627 / RB-0141 remains pending.


# 2026-11-30 — WP15 complete; WP14 remains pending

- WP15 PR #1628 merged to main as `2f9e5377cb6157c20e72edb02964e1e7bb5ba51a`. Exact source head `23e615998c138aa9e5433e84f125b3b318379d4c` passed 8/8 required workflows: Governance `46375905533`, PHP Quality `46375905599`, Compatibility `46375905561`, Architecture `46375905492`, Package `46375905523`, Browser E2E `46375905511`, WordPress E2E `46375905541` (55/55), and CI Complete `46375905704`.
- All 11 owner findings are implemented. The custom viewport Media Library icon persists and renders; responsive CSS compilation and selected Gutenberg field picker/icon/badges pass; Customizer sidebar geometry passes after fixed-width containment.
- WP14 Issue #1627 / RB-0141 remains PENDING by owner instruction; no WP14 implementation was started. No production release, import, or P-006 promotion.


# 2026-12-03 — T04 native Gutenberg control parity

- Owner resumed Issue #1656 on current main 6babb96affff92132e7e30ad881f7cf9c6faed8f. PR #1668 opened from fix/gutenberg-native-control-parity-1656; initial candidate ebff3baba9df5066693cfb216f879611e0713db6. Native BorderControl, responsive BoxControl integration, canonical legacy-group consolidation, shared group unit compilation, nested editor CSS preview and consolidated Attributes are staged.
- Initial candidate Governance and Platform Compatibility passed; PHP Quality and Architecture rejected the new one-line associative palette array. Corrected formatting and strengthened custom-unit, metadata, and compatibility coverage in the follow-up. Exact-head CI remains mandatory; no completion claim. RB-0143 tracks this lane. Local git checkout unavailable due network restriction; editor JS and E2E body syntax checked in V8. WP14 #1627 remains deferred.

- PR #1668 head 628a5b8fff006ccf34bdd95247aac6fa290f2bc8: seven workflows PASS; WordPress E2E 47109857447 55/57; WP11 width role timed out and native BorderControl locator matched two groups; CI Complete 47109857714 failed. Follow-up fixes both locator paths, guards meta hydration and restores Elementor selector compatibility. Fresh exact-head verification required.


# 2026-12-03 — T04 complete

- PR #1668 exact head 6be53e86b73dea1f2ef36644d04ac35b94f25142 passed all 9 required workflows: Governance 47114275333, PHP Quality 47114275403, Architecture 47114275500, Platform Compatibility 47114275495, Changelog 47114275340, Package 47114275388, Browser E2E 47114275374, WordPress E2E 47114275494 (57/57), CI Complete 47114275429. Merged as d592e3b45ac734105c409fa5f3bc2f5d0e35cdc8; issue #1656 closed. WP14 #1627 remains owner-deferred.
- Corrected candidate passed native spacing/border and responsive legacy/custom-unit tests; WP11 content width also passed. No production or Pro release. Historical failed candidates retained in RB-0143.


# 2026-12-03 — T05 / Custom Code workspace start

- Fresh base da83337059c06131f28b3e7d46c8beca741916ed (T04 docs #1669 merged). T05 working scope: Issue #1659, bounded focused editor increment. Reuses the existing snippet form, row IDs, capability and nonce checks, and canonical storage; single-row focus mode, return to list, dirty state/leave-page protection, Ctrl/Command+S, duplicate-submit guard and paired browser persistence assertions. No server execution, storage migration, new dependency, or PHP/AI executor; dedicated syntax-aware editing and validation remain open.
- Original conversational T05 mapping not recoverable; #1659 is the latest open directly related roadmap and working assumption. WP14 remains owner-deferred. Exact-head CI and merge remain required; keep #1659 open. RB-0144 records focused editor merge gate.


# 2026-12-03 — T05 first increment accepted; second staged

- PR #1670 exact head 05384da87835b892d061b06858a824d3057d1506 passed 9/9 workflows; WordPress E2E 47131370104 passed 57/57; merged 4fa1be61f2bba80526c8854bbfbb6996cb3c00fe. Issue #1659 remains open.
- Second workspace increment: optional native WordPress CodeMirror in focused mode, language settings limited to permitted Free types, plain-text fallback, text synchronization, keyboard save, and server-side preflight rejecting invalid editable rows before option writes. Existing protected rows, IDs, nonce/capability checks and frontend execution semantics remain unchanged. No PHP executor, full JS parser, or new dependency. RB-0145 exact-head gate pending. T05 working mapping #1659; WP14 remains deferred.

- PR #1671 head 7ddfd2cb0ceb78634577f035622d9782becd842b: WordPress E2E 47136614705 passed 57/57 including native editor round trip and invalid-save preservation. Browser Accessibility, Platform Compatibility, Package, Governance and Changelog passed; PHP Quality 47136614651 and Architecture 47136614857 rejected two associative array declarations in SiteKitAdmin.php (lines 76 and 202), CI Complete 47136614863 failed. Formatting corrected; fresh exact-head CI required.


# 2026-12-03 — T05 native editor accepted; counters staged

- PR #1671 corrected exact head f29c688c552a1ab522272fb7f346e1a602d5bbce passed 9/9 required workflows: PHP Quality 47142209897, Platform Compatibility 47142209885, Governance 47142209847, Changelog 47142209899, Architecture 47142209886, Package 47142209889, WordPress E2E 47142210004 (57/57), Browser Accessibility 47142209890, CI Complete 47142209998; merged 8b013c4f289a7843d1811ea38ef6f8174acdf541. Native editor and invalid-save preservation accepted.
- Workspace counters increment: status, language and location option labels count the editable saved rows (including pending metadata edits, excluding new unsaved placeholders and protected rows); counts remain independent of current filters. Clear filters resets search and all three selectors, restores list and focus. No storage or execution change. Full JavaScript syntax rejection is not claimed. RB-0146 exact-head CI required. WP14 remains deferred; #1659 remains open.
