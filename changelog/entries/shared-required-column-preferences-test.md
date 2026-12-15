# Shared required-column preference regression

- Add browser coverage for a non-Name required column overriding an older hidden preference, omission of its visibility toggle, and preservation/editing of an optional column preference.
- Uses the public shared toolkit without changing production markup or styles. Execution pending in CI.

- Mount the shared-table test fixture inside the actual WordPress content surface so the admin sidebar does not obscure its settings button. Browser rerun required; a separate Elements-list failure remains under investigation.
