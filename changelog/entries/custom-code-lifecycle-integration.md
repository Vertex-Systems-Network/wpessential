# Custom Code lifecycle integration milestone

- Reconcile README and recovery checkpoint with verified merged shared-list configuration and seven passing workflows.
- Record managed-table versus legacy authoring/runtime boundary before lifecycle integration; no activation, migration or runtime cutover performed.
- Lifecycle commands, UI integration and acceptance evidence remain pending in this milestone.

- Add opt-in expected_revision validation with a scoped row lock and atomic recheck inside the existing snippet/revision transaction; stale updates fail before writes and rollback through the existing path. Lifecycle UI and integration tests remain pending; no new mutation endpoint exposed.

- Integrate managed lock/unlock/trash/restore/deactivate/draft service and typed AJAX route through existing nonce/capability dispatcher. Preserve source and use expected revisions; no legacy execution writes or activation.
- Add lifecycle lock/trash/restore, source preservation, stale revision and concurrent-write failure coverage. Shared row/bulk UI and full integration acceptance remain pending.

- Connect managed lock/unlock/trash/restore to existing shared row actions, selection/bulk controls and confirmation runner; suppress unsupported edit/activation/delete actions.
- Add in-flight guard, accessible action feedback, revision-response validation and shared remote refresh event after success/failure to recover partial bulk outcomes. UI warns that execution remains legacy. Full E2E verification pending.
