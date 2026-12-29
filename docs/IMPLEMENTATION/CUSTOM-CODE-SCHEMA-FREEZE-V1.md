# Custom Code table schema freeze V1

**Decision state:** CC-B schema is frozen against current Free/Pro migration sources. Empty-table DDL (#1696), scoped repository (#1697), read-only preflight (#1698) and owner requirements (#1699) are merged. A resumable import/verification backend is under implementation; visible progress controls and runtime cutover/rollback remain separate gates.
**Base:** main at `5f7e0a55d805c22be3689de2e76b01904edce0fc`.
**Storage owner:** Free Custom Code; fixed internal WordPress tables via the existing Free Platform migration runner. This is separate from the Pro Custom Tables Builder.

## Source-grounded constraints

- The current legacy option is `wpessential_site_kit_snippets`; rows use `id`, `title`, `type`, `scope`, `location`, `enabled`, `code`, `updated`, and optional `condition`, `page_ids`, `priority`.
- Legacy code is capped at 262,144 bytes. The schema must store that source without truncation.
- Existing IDs are sanitized lowercase alphanumeric strings up to 32 characters. Preserve valid unique IDs exactly; use deterministic, collision-checked IDs only for missing, malformed or duplicate legacy IDs and retain the original row payload.
- The Free migration runner calls `apply()` before writing the applied marker. Any migration work before the marker must be safe to repeat after interruption.
- `Plugin::createPersistenceServices()` runs registered core migrations on plugin bootstrap. Its existing schema migrations are non-destructive. Therefore the Custom Code schema migration may create empty tables at bootstrap; it must not import user rows, switch rendering, or mutate the legacy option.
- The database adapter supports the base network table prefix, charset/collation, prepared queries, transactions and error inspection. MySQL DDL may auto-commit, so safe retry depends on `CREATE TABLE IF NOT EXISTS`, not on a DDL transaction.
- Existing Free migration sequences are 60, 70, 80, 90, 900; compatible Pro currently uses 100, 110 and 220–222. Sequence 120 is the next unused slot in the reviewed pair and is reserved for the first Custom Code schema migration. Verify the current pair again at implementation head.

## Fixed tables

Names are derived only from `DatabaseAdapterInterface::networkTablePrefix()`. Every record is scoped by both `network_id` and `site_id`. Use InnoDB and the adapter's charset/collation. Do not add foreign keys; enforce relationship integrity in repository transactions so upgrades remain compatible with supported WordPress database engines.

### 1. `wpe_custom_code_snippets`

| Column | Type / rule | Purpose |
|---|---|---|
| network_id, site_id | BIGINT UNSIGNED, required | Multisite scope |
| id | CHAR(32), required | Immutable stable snippet key; legacy valid IDs survive |
| name | VARCHAR(120), required | List/editor name |
| description | TEXT, required | Snippet description |
| language | VARCHAR(24), required | Canonical lowercase language key |
| source_code | MEDIUMTEXT, required | Source text; retains the current 256 KiB limit |
| priority | SMALLINT UNSIGNED, required, 0–1000 | Deterministic placement order |
| status | VARCHAR(16), required | draft, active, inactive, trash |
| is_locked | TINYINT(1), required | Independent edit-protection flag |
| hook_location | VARCHAR(32), required | One of the eight logical placement keys |
| display_rules_json | LONGTEXT, required | Versioned typed targeting rules |
| breakpoint_ids_json | TEXT, required | Stable Layout breakpoint identifiers |
| shortcode_key | VARCHAR(48), required | Immutable, unique within network/site scope |
| author_id | BIGINT UNSIGNED, nullable | Creator |
| revision_no | BIGINT UNSIGNED, required | Current revision counter |
| created_at, updated_at | DATETIME(6), UTC | Creation and latest edit |
| activated_at | DATETIME(6), nullable, UTC | List Date column and date filter |
| legacy_record_json | LONGTEXT, nullable | Exact imported row for preservation/rollback |

Primary key: `(network_id, site_id, id)`. Unique index: `(network_id, site_id, shortcode_key)`. Lookup indexes: `(network_id, site_id, status, updated_at)`, `(network_id, site_id, hook_location, status)`, `(network_id, site_id, language, status)`, and `(network_id, site_id, priority, id)`.

The user-facing **Date** column/filter maps to `activated_at`; **Created at** maps to `created_at`. Activation/deactivation status transitions update the activation date only on activation. Editing an active record changes `updated_at`, not `activated_at`.

### 2. `wpe_custom_code_tags`

Columns: `network_id`, `site_id`, `id CHAR(32)`, `label VARCHAR(191)`, `normalized_label VARCHAR(191)`, `author_id` nullable, and UTC `created_at`/`updated_at`. Primary key `(network_id, site_id, id)`; unique normalized label per scope. Normalization is case-insensitive, trimmed Unicode text; display label preserves the user's chosen spelling. Empty labels are invalid.

### 3. `wpe_custom_code_tag_relations`

Columns: `network_id`, `site_id`, `snippet_id CHAR(32)`, `tag_id CHAR(32)`, `created_at`. Primary key `(network_id, site_id, snippet_id, tag_id)`; reverse lookup index `(network_id, site_id, tag_id, snippet_id)`. Repository mutations verify both parent records exist in the same scope and remove relations when a tag or snippet is explicitly deleted.

### 4. `wpe_custom_code_revisions`

Columns: `network_id`, `site_id`, `snippet_id CHAR(32)`, `revision_no BIGINT UNSIGNED`, `snapshot_json LONGTEXT`, `checksum CHAR(64)`, `author_id` nullable, `reason VARCHAR(32)`, and UTC `created_at`. Primary key `(network_id, site_id, snippet_id, revision_no)`; unique `(network_id, site_id, snippet_id, checksum, revision_no)` is intentionally not used for deduplication because restoring the same code creates a new auditable revision. Index `(network_id, site_id, created_at)`.

Each revision snapshot contains the snippet's editable configuration and source code, excluding volatile counters. A restore writes a new current revision; it never rewinds or deletes revision history.

## State and lifecycle semantics

- Publishing/activating sets `status=active`; Draft sets `draft`; Deactivate sets `inactive`; Trash sets `trash`. Lock is an independent boolean, not a status.
- Locked rows reject content edits, duplicate, trash and activation changes until a capability-checked unlock action. A privileged unlock is separately auditable.
- Trash is excluded from runtime output and is recoverable. Hard deletion is a later explicit retention operation, never a normal bulk action.
- A new snippet receives a random 32-hex immutable ID and a shortcode key derived once from that ID. Title edits do not alter the shortcode key. Duplicate gets a new ID/key, status draft, and no copied revision identity.
- The list tab “Locked” is a filter on `is_locked=1`; status count views filter the status field. Count and filter definitions are independent and documented by the repository API.
- Current language, hook, targeting and breakpoint capability validation stays in the application layer. Persisting a language key never enables that language's runtime.

## Legacy import and rollback

Schema creation and data import are separate operations.

1. The versioned migration `120.custom-code-storage-v1` (sequence 120) creates the four empty tables only. It is registered through the Free persistence bootstrap and uses stable, retry-safe `CREATE TABLE IF NOT EXISTS` statements. It does not import, update, or delete any option data.
2. A separate importer runs only through an explicit, permission-protected admin action after Custom Code is active. It copies bounded batches, validates rows with the existing Free cleaning rules, preserves each full source row in `legacy_record_json`, maps `title` to `name`, `type` to `language`, `code` to `source_code`, and `enabled` to active/inactive. It preserves page/device/location/priority semantics in versioned rules.
3. Per-site control metadata in a dedicated non-content option stores import version, legacy option digest, cursor, counts and phase. It stores no source code and is not a second snippet repository. Re-running a batch is idempotent by scoped stable ID and source digest.
4. While copying and verifying, frontend rendering continues to read only the legacy option. Compare source/import row counts and canonical digests; verify malformed/protected PHP/unknown rows are preserved as inert raw payload.
5. Cutover is one explicit source-of-truth switch after verification. Runtime reads exactly one repository. No dual rendering or fallback-to-both behavior is permitted. If a read fails after cutover, fail closed and surface an admin diagnostic.
6. Rollback first verifies that the canonical table data can be exported to the legacy row shape without loss. If a newer feature row cannot be represented, do not silently switch back; retain table mode and use a verified backup/recovery path. Keep the original option and raw imported payload during the initial retention window.

Any partial schema creation can be retried. Import interruption resumes from the stored cursor; source digest mismatch restarts verification and does not discard already imported rows. The first implementation must prove these conditions before cutover.

## CC-B implementation gates

- Confirm sequence 120 and migration registration against the exact main and compatible Pro head.
- The migration, table-name value object, repository interface/adapter and read-only dry-run preflight are implemented in merged PRs #1696/#1697/#1698. The resumable importer/verification backend is on `implementation/custom-code-resumable-importer-1659`; hosted exact-head checks remain required. Progress UI, runtime cutover and rollback remain separate.
- Add CI/runtime coverage for DDL partial failure/retry, site/network scoping, duplicate/malformed legacy IDs, preservation of unknown rows, interrupted batches, digest mismatch, cutover single-source output, and rollback.
- Keep schema migration non-destructive. Do not include the importer in plugin bootstrap.
- No table runtime or UI claim until exact-head checks, package upgrade compatibility and WordPress persistence evidence pass.

## Scope exclusions

This schema freeze is separate from the DDL implementation proposed in PR #1696. It does not move data, change rendering, build the list/editor, enable PHP/external runtimes, or authorize arbitrary SQL/DDL through UI, REST, CLI or AI.
