# Custom Code server-backed list UI

- Extend the shared list-table toolkit with an opt-in remote data source while preserving local table behavior.
- Add a read-only Custom Code managed list with the requested columns, default visibility, status counts, server pagination, search, whitelisted sorting, and available filters.
- Keep the existing legacy editor and importer reachable below the new table; do not change the active snippet storage or execution path.
- Add WordPress/browser coverage for remote search, paging, status views, filter payloads, safe row rendering, and legacy-screen access.
- Fix the WordPress E2E compatibility checks to close Screen Options with its drawer close control and expand the intentionally collapsed legacy editor before exercising its save flow.
- Target the legacy editor's own summary explicitly because the panel also contains a separate help summary; this keeps both legacy-flow E2E checks unambiguous.
- Scope limits: no snippet writes, source display, runtime cutover, PHP execution, production import, shortcode copy, full device/Display On query support, or full module completion.
