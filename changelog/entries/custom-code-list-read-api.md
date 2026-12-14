# Custom Code table list read API

- Add a capability and nonce protected, read-only list route over the scoped Custom Code repository.
- Bound pagination and validate status views, search, language, hook, priority/date filters and sort fields.
- Return list-safe columns and global status counts without source code, legacy payloads or raw targeting data.
- Add unit coverage for pagination, count views, validation and source-code exclusion.
- Continue to leave the legacy option as the active authoring and rendering source; no production data import or runtime cutover.

- Apply WordPress Coding Standards array layout and alignment to the read model after the first hosted PHPCS run.

- Keep list filter sanitization testable outside WordPress by falling back to PHP tag stripping when the WordPress sanitizer is unavailable.

- Remove redundant list text sanitization because search values are bounded and SQL-wildcard escaped; use generic integer validation errors to keep diagnostics out of output.

- Resolve the isolated PHPUnit WordPress-helper dependency; search is length-bounded and repository SQL escaping protects the query.
