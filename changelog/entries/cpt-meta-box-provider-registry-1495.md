# CPT trusted meta-box provider registry

## Changed

- Added a CPT-owned registry for trusted native `register_meta_box_cb` integrations, selected by stable provider ID.
- Added an Expert-tier CPT selector showing only currently available registered providers; saved unavailable provider IDs remain visible and block runtime registration until the integration returns.
- Resolved provider IDs only at the `register_post_type()` boundary and kept callback descriptors out of Definition storage and UI output.
- Preserved explicit disabled behavior and added portable export warnings when a custom provider depends on its source plugin.
- Kept custom REST endpoints, endpoint authentication, request schemas, and arbitrary controller classes outside the CPT runtime lane.
- Kept Basic settings as the first main-column section; moved only the Editor sections navigation from the right settings rail into a sticky left navigation beside the selected option panels. The Editor settings rail stays intact.
- Preserved complete README and coordination JSON blobs while publishing the PR update; compacted the checkpoint and recorded the exact-head recovery checks.

## Evidence

- Source implementation only; exact-head CI acceptance is pending. No production registration or data migration was performed.

## Sibling merge reconciliation

- Integrated the accepted CPT/Taxonomy editor and description-audit changes from PR #1683 against fresh `main`; preserved the stable trusted-provider ID contract and require exact-head provider/export checks.
