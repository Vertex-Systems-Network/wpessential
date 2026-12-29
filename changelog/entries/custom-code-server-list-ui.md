# Custom Code server-backed list UI

- Extend the shared list-table toolkit with an opt-in remote data source while preserving local table behavior.
- Add a read-only Custom Code managed list with the requested columns, default visibility, status counts, server pagination, search, whitelisted sorting, and available filters.
- Keep the existing legacy editor and importer reachable below the new table; do not change the active snippet storage or execution path.
- Add WordPress/browser coverage for remote search, paging, status views, filter payloads, safe row rendering, and legacy-screen access.
- Fix the WordPress E2E compatibility checks to close Screen Options with its drawer close control and expand the intentionally collapsed legacy editor before exercising its save flow.
- Open the collapsed legacy editor deterministically in content-focused E2E tests and reopen it after navigation before saving.
- Reopen the legacy disclosure after each native admin-post save redirect before asserting the editor state.
- Reopen it after the keyboard-save redirect before reading the persisted focused-editor value.
- Scope limits: no snippet writes, source display, runtime cutover, PHP execution, production import, shortcode copy, full device/Display On query support, or full module completion.
