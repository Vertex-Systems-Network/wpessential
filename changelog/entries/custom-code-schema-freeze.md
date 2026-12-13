# Custom Code schema freeze

- Freeze the four-table internal Custom Code data model, multisite scope, status/lock/date semantics and stable shortcode/revision behavior.
- Separate bootstrap-safe empty-schema DDL from a resumable, permission-gated legacy import and explicit cutover/rollback.
- Document source-grounded migration retry constraints; no schema, data, UI or runtime code is implemented by this decision.

- Correct Markdown diff whitespace flagged by the exact-head Governance Gate.
