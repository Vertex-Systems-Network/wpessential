# Custom Code storage contract V1

**Status:** CC-A decision record; implementation is not included.  
**Owner:** Free Custom Code module.  
**Decision:** Use the existing Free Platform fixed-migration lifecycle to create and own a fixed, plugin-internal snippet table. Do not depend on the Pro Custom Tables Builder.

## Why this is the compatible boundary

Custom Code is a Free module. The user-facing Custom Tables Builder is in the Pro repository and cannot be a runtime dependency of Free Custom Code. Free already owns a fixed-migration registry, runner, and coordinator used for fixed plugin schemas. A snippet table is a fixed module schema, not a user-created arbitrary table definition.

The internal table is not exposed as a Custom Tables Builder object and does not grant users or AI arbitrary DDL, SQL, or migration abilities. Pro’s builder remains a separate product feature. No Pro code is copied into Free and no second migration engine is introduced.

## Ownership and lifecycle

- Free Custom Code owns the schema, repository adapter, migration identifier, indexes, and data-retention policy for its internal records.
- Register the migration through the existing Free Platform migration service at the normal persistence bootstrap point. Use a stable ID/sequence and existing recovery-plan rules.
- Schema changes use forward, versioned migrations through that same lifecycle. Do not run ad hoc DDL from module activation, UI requests, REST/AJAX, CLI, or AI abilities.
- Restrict table names to the plugin’s established prefix and derive the physical name using the WordPress database prefix. Use the project’s adapter/contracts and prepared operations; never accept table or column identifiers from user input.
- Keep this schema internal. Do not register it as a Pro Custom Tables definition, expose it in generic table CRUD, or make its rows available through generic SQL or AI tools.
- Existing module capability checks and nonce boundaries remain mandatory for every record mutation. Runtime output continues to fail closed.

## Logical record model (freeze before DDL)

The first schema implementation must support the product contract without overloading a single serialized option:

| Entity | Required data |
|---|---|
| Snippet | Stable immutable ID/key; name; description; language identifier; source text; priority; status (draft, active, inactive, trash); lock flag; hook placement; typed display rules; breakpoint IDs; shortcode key; author; created/updated timestamps |
| Tag | Stable ID; normalized unique label; created/updated metadata |
| Snippet-tag relation | Snippet ID and tag ID with uniqueness and lookup indexes |
| Revision | Snippet ID; immutable revision ID; source/config snapshot; author; timestamp; reason; integrity/version metadata |

Do not implement DDL until the repository’s existing migration and persistence contracts are checked for naming, ID types, transaction support, indexes, and recovery semantics. Table count and exact columns are a CC-B schema freeze. If the platform adapter cannot safely represent the needed relationships, record that gap and extend its contract before shipping a parallel storage path.

Status and lock are independent. Lock prevents edits and destructive/activation changes except for an explicitly authorized unlock path; it does not create a seventh status. Trash is recoverable and excluded from rendering. Deactivation preserves the snippet as inactive. Duplicate creates a new stable key and draft, excluding revision identity and output activation.

## Legacy option transition

Current legacy source: wpessential_site_kit_snippets. Preserve every row, unknown field and stable legacy ID. PHP and unknown language rows remain inert.

1. Add an idempotent importer with deterministic legacy-ID-to-snippet-ID mapping. It must detect already imported rows and update only through an explicit migration state/version, never append duplicates on each request.
2. Keep the legacy option unchanged throughout import and verification. Record counts and a digest/checkpoint sufficient to identify missing or changed rows without storing source code in logs.
3. Introduce a repository cutover only after round-trip verification demonstrates all rows and configuration survive. During cutover, exactly one storage source is authoritative for rendering; never render both sources.
4. Provide a recoverable rollback that restores the old read path and leaves the new table and legacy option intact. Do not delete the option during the first release.
5. Remove legacy data only in a later, separately reviewed cleanup after an explicit retention window and verified backup. Cleanup is not part of CC-B.

Import failures must be retryable and fail closed for rendering. A partial import must never result in duplicate output or an empty destructive cutover. Preserve the current safe-mode behavior.

## Shared UI and adjacent contracts

- List and New/Edit screens consume the shared CPT list-table and configuration-driven BuilderEditorScreen contracts. Custom Code supplies configuration; it must not fork either UI.
- Custom Code persistence remains behind a module-owned repository interface. Shared UI does not become the data owner.
- Tags and revisions use the schema above unless a repository-wide accepted owner contract already exists and meets these integrity/rollback requirements. Do not create an undocumented second owner.
- Hook mapping, breakpoint behavior, language capabilities, targeting grammar, and runtime rendering remain governed by the module plan; this document does not authorize PHP or external runtimes.
- No changes to Pro entitlements or Pro tables are part of this decision.

## CC-B entry criteria

Before writing migration code or DDL, freeze and review: exact schema and table names; stable ID mapping; adapter transaction behavior; index/size limits; migration sequence/recovery plan; import checkpoint and retry semantics; cutover toggle; rollback procedure; and the WordPress upgrade/package compatibility evidence. CC-B is ready only when these are documented against the actual Free source contracts.

## Non-goals

This contract does not implement a table, move data, alter the Custom Tables Builder, enable PHP execution, add an external code runner, scrape internet code, or claim any UI/runtime feature is complete.
