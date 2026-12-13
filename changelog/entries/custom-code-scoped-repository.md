# Custom Code scoped repository

- Add the module-owned repository interface and MySQL adapter for site/network-scoped snippet lookup, filtering, counts and validated upsert.
- Register the repository in the Free Custom Code module when the canonical platform database service is available.
- Keep the legacy option as the sole rendering and edit source; repository does not switch output or import rows.

- Save each snippet snapshot and its numbered revision atomically, with rollback on either write failure.

- Reformat repository code to satisfy WordPress coding standards and separate SQL, validation and transaction responsibilities.

- Preserve the distinction between absent legacy payloads and empty targeting arrays on repository reads.

- Align WordPress coding-standard assignments and quote static SQL fragments with single-quoted PHP strings.

- Normalize assignment and array-key alignment after the initial formatting cleanup.

- Accept stable legacy-length IDs in their derived shortcode keys so migration can preserve existing identifiers.

- Preserve valid SQL empty-string literals in the interpolated snippet upsert query.

- Restore strict validation comparison syntax after assignment alignment cleanup.
