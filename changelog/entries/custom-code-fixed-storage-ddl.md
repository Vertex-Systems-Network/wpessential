# Custom Code fixed storage DDL

- Add the Free-owned table-name value object and idempotent migration for snippets, tags, tag relations and revisions.
- Register the empty-schema migration in Free persistence bootstrap at migration sequence 120.
- Keep legacy option reads/writes and frontend rendering unchanged; import and cutover remain future gated work.

- Document the migration exception as an internal diagnostic for WordPress Plugin Check.
