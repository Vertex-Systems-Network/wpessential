# CPT and Taxonomy revision history and author tracking

## Added
- Record created and last-modified authors from the trusted execution context, with saved UTC timestamps displayed in the site's configured date and time format.
- Retain canonical revision snapshots for CPT and Taxonomy saves, status changes, lock changes, trash/restore and supported imports, together with payload, status, dependencies and checksum.
- Provide a paginated revision history dialog with revision number, status, author and date/time, selectable previous-revision preview, side-by-side current/previous settings and changed-setting names.
- Restore previous settings as a new revision through the existing authorized validation and save path, with explicit confirmation and stale-revision checks. Keep the current lifecycle, identity, lock and dependencies; reject incompatible, locked or trashed entries.

## Fixed
- Correct the revision-summary PHP formatting and null handling to meet the PHP quality gates.
- Use a canonical numeric migration ID so WordPress activation and upgrades can record the additive migration in the persistent migration ledger.

## Compatibility and migration
- Create the scoped Definition revision history table using the non-destructive migration `090.create-definition-revisions`; snapshots share the canonical save transaction and rollback on a failed write.
- Retain the last known pre-tracking snapshot on the first tracked edit; do not invent previous overwritten revisions or unrecorded authors. Permanent deletion also removes scoped history.
- Add disposable MySQL and browser regression coverage for migration ledger idempotency, attribution, isolation, stale writes, rollback, pagination, comparison and restoration for both editors.
- Accepted in PR #1678 after all 11 exact-head CI workflows passed; no live data migration or production release was performed.
