Earlier checkpoint history (including T04 and WP15 acceptance) is retained in immutable main commit `a4c5d63396b8b9cfbc809c881e17928010063742` at `.ai/state/LAST-CHECKPOINT.md` and existing archives.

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


# 2026-12-03 — Independent full-width fix accepted; T05 integration

- PR #1674 exact head 3c3eb1af4c0e27c5c320593766f8f7b883457953 passed 7/7 applicable workflows: CI Complete 47149300242, WordPress E2E 47149300530 (57/57), Browser E2E Accessibility 47149300612 (43/43), Changelog 47149300552, Governance 47149300768, Package 47149300452, Architecture 47149300808. Merged 978c3e0f4802e9633eb693683ff757350c759516; Issue #1673 closed. CPT/Taxonomy Add/Edit and list panels fill available width; desktop and narrow viewport regression accepted.
- PR #1672 initial head ec0b3e330b79ac834ecd1ed113f09a0af3fbbdfa passed 7/9 workflows; WordPress E2E 47146703110 56/57 (Custom Code tests passed; WP15 custom viewport persistence poll timed out). CI Complete 47146703439 failed. Failed job retry requested; main subsequently advanced by #1674. Fresh integrated exact-head CI required; no assertion weakened.


# 2026-12-03 — T05 counters accepted; CPT/Taxonomy editor workspace staged

- PR #1672 integrated exact head 1dff80a462ddcff0ede1a214328da1e380800da5 passed 9/9 workflows: PHP Quality 47154494873, Changelog 47154493568, Platform Compatibility 47154492745, Governance 47154492931, Architecture 47154492752, Package 47154492793, Browser Accessibility 47154492929, WordPress E2E 47154492686 (57/57), CI Complete 47154492798. Merged a4c5d63396b8b9cfbc809c881e17928010063742. Custom Code filter counters and reset accepted; #1659 remains open for portability, placement, history and AI workflows.
- Issue #1675 / PR #1676: shared CPT/Taxonomy editor workspace with required markers using toolkit danger token; sticky lifecycle/status/actions/lock/levels/Wizard settings rail; Basics remains above level-aware section tabs with optional All sections overview (initial view). Existing form, controls, payload, permissions and validation retained. Expert is the existing third settings level. Responsive and keyboard/setting-search/validation integration, packaged tests. Exact-head CI pending RB-0148.

# 2026-12-03 — CPT/Taxonomy export and revision metadata continuation

- Owner continuation: shared PHP highlighting/plain-text and capability/nonce-protected single-recipient email export staged; actual persisted creation/update timestamps exposed in WordPress site time. Actor attribution and complete revision history/compare/restore are not implemented; existing definitions retain only current payload, and the original UI slot forbids schema mutation. Require separate bounded persistence scope, migration, transactional history and exact-head evidence; do not infer historic snapshots or authors. Head 81beba0 failed TypeScript hidden-property typecheck and PHPCS associative-array layout; both corrected; fresh CI required. No live email sent or production DB changed.

# 2026-12-03 — CPT/Taxonomy canonical revision history staged

- PR #1676 exact head 675906068c1bcfe633d054d81c70e30194e7c83e: 8/11 workflows passed (PHP Quality 47170717428, Platform Compatibility 47170717477, Architecture 47170717416, Changelog 47170717346, Governance 47170717504, CPT Runtime 47170717229, Taxonomy Runtime 47170717518, Package 47170717410); WordPress E2E 47170717408, Browser Accessibility 47170717889 and CI Complete 47170717396 still running at last observation.
- Issue #1677 / draft PR #1678 stacks on #1676: scoped Definition history migration, transactional snapshots with trusted actor attribution, author display, paginated history, comparison and settings restore via existing save policy staged in 012d0b7, a5e8c31 and 173e1487. MySQL and packaged browser regression assertions added; not executed locally or certified. Old overwritten revisions and pre-tracking authors cannot be reconstructed. Keep draft; merge #1676 first only when exact-head green, reconcile against fresh main, then verify history candidate under RB-0149 before merge. No live database or mail operation.

- PR #1678 initial exact head 173e1487: PHP Quality 47172582140 and Taxonomy Runtime 47172581965 stopped on PHPCS multiline array_map call signature (three errors); formatting corrected, fresh exact-head evidence required.

- PR #1678 head 41b9e235: PHP Quality/Architecture failed on redundant nullsafe property access; WordPress E2E/Package failed at boot because migration ID 007a violates canonical NNN.slug. Corrected author lookup and assigned canonical 090.create-definition-revisions / sequence 900. Added persisted migration-ledger regression and expanded feature/fix/compatibility changelog. Fresh exact-head CI required. PR #1676 head 6759060 WordPress E2E 47170717408 now PASS; 9/11 workflows passed, Browser Accessibility and CI Complete still running at observation.

- PR #1676 head 6759060: WordPress E2E and eight other workflows passed (9/11); Browser Accessibility 47170717889 reported 41/45. Fixed ambiguous Editor support and duplicate revision metadata selectors, and explicitly selected Essential behavior for REST interactions after search. Parent repair 98c8ef1 integrated into history branch; all assertions preserved; fresh exact-head CI required.


# 2026-12-03 — CPT/Taxonomy workspace and revision history accepted; T08 resumed

- PR #1676 exact head 98c8ef1b87d9024aba6e5755d3428420dbdf9258 passed all 11 workflows (PHP Quality 47174285856, Changelog 47174286067, Architecture 47174285916, Compatibility 47174285997, Taxonomy 47174286023, Governance 47174285922, Package 47174286069, CPT 47174286138, Browser 47174286013 45/45, WordPress E2E 47174285996, CI Complete 47174286022); merged b410bd815268fd37ee003525b4b7a094b3b5068d; #1675 closed.
- PR #1678 exact head d03cf5dcd708f5290a3e6f35863f905ae420c6fa passed 11/11 (Governance 47174366558, Changelog 47174366471, CPT 47174366532, Taxonomy 47174366643, Package 47174366479, Compatibility 47174366482, PHP Quality 47174366626, Architecture/MySQL 47174366777, Browser 47174366457 45/45, WordPress E2E 47174366707, CI Complete 47174366434). Parent main merge tree equals tested #1676 source; no intervening source changes; merged e9c48a82c770e856dbfa02ced57e83ba0698db00, exact tested tree 5f0e48abc4f875f56190bc77373cf1eac7e017f0. Main push PHP Quality 47177889361 and Compatibility 47177889216 passed; #1677 closed. Legacy unknown history limitations remain.
- Owner confirmed T08 maps to Issue #1495. Source audit: template lock, effective args preview, URL preview, custom fields/page attributes/post formats supports, rewrite on/off and custom slug already exist (8/16 control families). Native REST controller, autosave, revisions provider IDs and late route boolean staged in caa0ac0; native-only catalog, runtime/export mapping, existing permissions/save/revision pipeline, no schema migration. Remaining: CPT UI import, trusted meta-box provider, adaptive labels semantics and provider-schema feature args. Exact-head CI required; no completion or parity claim.


# 2026-12-04 — T08 REST policy accepted; builder UX refinement staged

- PR #1679 exact head 56ba5aff7d4e1676d67c81d06355f8fa8a9a838d passed 11/11: Governance 47179063204, Changelog 47179063189, PHP 47179063023, Architecture 47179063057, CPT 47179063196, Taxonomy 47179063045, Compatibility 47179063086, Package 47179063244, Browser 47179063103, WordPress E2E 47179062893, CI Complete 47179063186; zero behind, no unresolved reviews; merged bb310b2ef2320624c50b40ec5386c7b15e038c7c. #1495 remains open.
- Owner screenshots / issue #1682 / PR #1683: shared CPT/Taxonomy UI refinement staged in 7e288eb and 6dc3e1d. Independent content/settings/navigation grid cards, sticky vertical sections and Wizard timeline, validation focus/scroll/dismiss and flat disclosure, viewport-anchored help arrow, field-specific descriptions, highlighted revision setting changes, existing canonical form and policies preserved. Mandatory incremental changelog rule in AGENTS.md and changelog/README.md plus CI synchronize gate; no released entries rewritten. Changelog 1/7 initially passed; exact-head remaining browser/runtime/architecture CI needed; audit all descriptions and responsive visual geometry. No production changes. #1680/1681 remain open; #1681 0ec295c repairs 20 PHPCS array errors with changelog. Integrate sibling branches in verified order, reconcile shared source/state without losing changes.

- Owner follow-up sidebar screenshot: classify editor controls by purpose rather than append order. Publishing first; separate editor preferences, navigation/timeline, activity/history and export cards; original actions retained, save primary, dates/author readable, no duplicate lock help. Paired DOM tests and incremental changelog updated. PR #1683 exact-head acceptance pending.

- T08 second bounded tranche: CPT label generation now uses the editor templates at the canonical projector, with automatic opt-out, hierarchy-aware parent labels, preserved explicit overrides (even exact matches), per-field state/reset and browser/projector regression assertions. Source f554e1e stacked on REST PR #1679 head 56ba5af. Existing absent automatic_labels uses documented default; explicit false remains native. RB-0151 pending exact-head; no production data migration. Remaining CPT UI import, trusted meta-box provider, typed structured support argument schemas.

- PR #1680 exact head 8c883f10ff4f54c861a18c89c74effe416ce70b5 passed all 10 workflows: Changelog 47182201125, Governance 47182201122, PHP Quality 47182201329, Compatibility 47182201070, Package 47182201067, CPT Runtime 47182201118, Architecture 47182201064, Browser 47182201161, CI Complete 47182201075, WordPress E2E 47182201436; zero unresolved reviews and accepted parent tree matched. Merged 7042e2ee0ebf5c34d49a14971da9f9a7c1910e86. #1495 remains open.
- Reconcile #1683 with accepted adaptive labels #1680 without overwriting the canonical label policy, frontend explicit/default states or regression tests. #1683 earlier TypeScript TS2322 was corrected in a52319f; #1681 latest 6679478 fixes module PHPCS, blocked preview feedback and editor audit readiness, awaiting CI. No production mutation.
