# Managed lifecycle acceptance boundary

The managed table list uses shared row/bulk lifecycle UI for lock, unlock, trash and restore. Requests carry expected revisions; the scoped repository rechecks under FOR UPDATE inside the snippet/revision transaction. Locked transitions and invalid/no-op state changes reject. Restore yields draft. Responses omit source and must match expected identity/revision/status/lock before client confirmation. Failure triggers remote refresh to reconcile partial bulk outcomes.

The route requires authentication, scoped update nonce and unfiltered_html through the shared dispatcher. Nonce exposure is capability gated. Nonces alone are not authorization.

Acceptance includes typecheck, lint/build, PHP quality/unit and required WordPress/browser integration checks on the final source head. New unit tests cover source preservation, lock/trash/restore, invalid requests, stale/concurrent failures and no-op rejection. Before/after visual comparisons and full browser lifecycle fixtures remain pending; do not infer those from compilation.

Execution still reads the legacy option. Managed lifecycle actions do not disable legacy executable output. The screen explicitly identifies this boundary; activation/edit/duplicate/permanent delete are not exposed by this integration. Full single-source cutover, rollback, common editor and broader framework migration remain outstanding.
