# 2026-11-30 — WP15 exact-head validation in progress

- Draft PR #1628 implements all 11 Site Tools Kit and block editor UI findings. Head `b9e1b3a90d5433448a7d7f633b1a5f4d5daf7b27` passed PHP Quality, Governance, Platform Compatibility (3 cells), and Distributable Package; Architecture Guards exposed compact-state contract defects, with all source quality checks passing.
- Compact state was corrected and older evidence archived. Repaired head `56870630176c1bd1d73a9b29f025e9ce7bc70a11` passed its gates after the compact-state repair. Next exact head `9cdfcc1bfeac99387cdc329e61b995b10aac2f75` passed Governance, PHP Quality, Architecture, Compatibility, Package and Browser E2E; WordPress E2E `46360480304` failed 3/54. Two failures were stale tests for the new Light/Dark and Remove snippet controls; the third exposed a real responsive value refresh defect on breakpoint switching. Added device-change field refresh and updated assertions; fresh exact-head RB-0142 pending. WP14 #1627 / RB-0141 stays pending per owner instruction.

Earlier verified checkpoint history is preserved in `docs/CHECKPOINT-ARCHIVE/LAST-CHECKPOINT-2026-11-29-pre-wp15.md` and prior archives.
