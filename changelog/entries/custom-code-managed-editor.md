# Managed Custom Code draft editing

- Add draft-only managed Create/Edit through the existing CPT/Taxonomy shared editor, with authenticated source read, capability-gated save and optimistic revision checks.
- Preserve existing targeting, status and legacy runtime on edit; new managed rows remain drafts and do not execute.
- Normalize managed edit response types and keep status feedback visible after saves.
- Consolidate the milestone in a single reviewable source commit; the follow-up records exact-head CI acceptance.
- Exercise row hover before opening the shared editor in the WordPress browser audit.
- Add schema driven device and display targeting controls with strict validation, persistence, revision reads, and inert execution semantics.
