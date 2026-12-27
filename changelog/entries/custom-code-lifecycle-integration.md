# Custom Code lifecycle integration milestone

- Reconcile README and recovery checkpoint with verified merged shared-list configuration and seven passing workflows.
- Record managed-table versus legacy authoring/runtime boundary before lifecycle integration; no activation, migration or runtime cutover performed.
- Lifecycle commands, UI integration and acceptance evidence remain pending in this milestone.

- Add opt-in expected_revision validation with a scoped row lock and atomic recheck inside the existing snippet/revision transaction; stale updates fail before writes and rollback through the existing path. Lifecycle UI and integration tests remain pending; no new mutation endpoint exposed.

- Integrate managed lock/unlock/trash/restore/deactivate/draft service and typed AJAX route through existing nonce/capability dispatcher. Preserve source and use expected revisions; no legacy execution writes or activation.
- Add lifecycle lock/trash/restore, source preservation, stale revision and concurrent-write failure coverage. Shared row/bulk UI and full integration acceptance remain pending.

- Connect managed lock/unlock/trash/restore to existing shared row actions, selection/bulk controls and confirmation runner; suppress unsupported edit/activation/delete actions.
- Add in-flight guard, accessible action feedback, revision-response validation and shared remote refresh event after success/failure to recover partial bulk outcomes. UI warns that execution remains legacy. Full E2E verification pending.

- Add local negative transition coverage for unsupported activation, missing records, invalid restore/unlock, trashed locking and locked restore; all must preserve the record without writes. PHP execution pending environment support.

- Owner requested GitHub-only development with interim CLI/CI deferred until the integrated milestone is final. Interim commits use skip-ci; final acceptance requires fresh normal required workflows. Local browser run was blocked fetching api.wordpress.org; typecheck, JS lint and build passed before this test-only update.

- Guard repeated lifecycle initialization, validate returned revision/status/lock state before client confirmation, and update confirmed client records to reject stale repeated requests.
- Prune old-page record identities after successful list loads and reject backend no-op draft/deactivate requests without creating revisions; extend negative transition coverage.
- Interim runners remain deferred by owner instruction; these changes are NOT EXECUTED acceptance evidence.

- Restrict lifecycle nonce exposure to principals with unfiltered_html while preserving independent dispatcher authorization. Add malformed-payload tests proving invalid requests cannot access the repository.
- Finalize the bounded managed lock/unlock/trash/restore integration for required CLI/CI validation. Runtime cutover, full editor, activation and visual certification are outside this bounded acceptance and remain pending.

- Bind action state to currently rendered rows. Discarded list responses can no longer clear the action state of the visible page.
