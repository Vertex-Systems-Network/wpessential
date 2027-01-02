# Migration batch preflight

Use the migration coordinator pendingIds() after module registration to inspect ordered work without applying migrations. runPending() checks every recovery declaration before applying the first step. A failed apply leaves that ID pending for retry. Earlier completed steps remain recorded. Inspect pendingIds() again after late registrations. This is a per-store report and does not claim deployment across installations.

The runner reads each checkpoint back before applying the next step. If a checkpoint fails, inspect the actual schema and repair the state store before retrying. Restore the snapshot when an interrupted step cannot safely be replayed. Confirm pendingIds() separately in each installation after all modules register.
