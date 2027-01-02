# Migration batch preflight

Use the migration coordinator pendingIds() after module registration to inspect ordered work without applying migrations. runPending() checks every recovery declaration before applying the first step. A failed apply leaves that ID pending for retry. Earlier completed steps remain recorded. Inspect pendingIds() again after late registrations. This is a per-store report and does not claim deployment across installations.
