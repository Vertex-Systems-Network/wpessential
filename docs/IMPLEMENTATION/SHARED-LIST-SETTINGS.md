# Shared listing preferences

Pass columns and filters from listingOptions to enhanceTable with a unique table ID, settingsButton and settingsPanel. For example, perPage 7 and a select filter with visible false restore a custom page size of seven and a hidden filter.

Reset to Default removes only the active table preference key from browser storage, restores schema visibility, pagination, scope and size, and returns to page one. Hidden filters are cleared. Required columns stay visible. Remote adapters cap page size with maxPerPage. WordPress screens use the current admin directory, userSettings.uid and table ID to isolate preferences in localStorage. A legacy unscoped record has no owner metadata. The first account opening that table inherits it, and the old key is removed after a successful copy. Without a valid WordPress user ID, standalone tables continue using the legacy key. Preferences do not sync between browsers.

## Select filter identity

For a schema filter such as `{ "key": "target", "type": "select", "label": "Target", "visible": false }`, listingOptions resolves the current column index for filtering and keeps the key for visibility. The drawer saves `field:target` even when columns move. Keep keys unique and stable across releases.

Previously saved `column:0` flags use the current position until the first settings save. Save before reordering if migrating an old installation. A stored boolean for the stable key takes precedence. Direct table adapters without filter keys retain positional storage.

## Configured choices and integer ranges

Use the existing filters array with column keys. Both controls may target one column.

```json
[
  { "key": "count", "type": "select", "label": "Count", "visible": true, "values": [{ "value": "0", "label": "None" }] },
  { "key": "count", "type": "numberRange", "label": "Count", "visible": false, "min": 0, "max": 100 }
]
```

Select values match cell text or split tokens. Omit values for automatic discovery. Supply 1 to 500 unique nonempty string values with display labels. Integer bounds are inclusive. Blank inputs leave that side open. Local filtering expects plain integer cell text and excludes missing values while a bound is active. Remote adapters receive ranges by key and must validate them independently. Invalid bounds leave the entire applied filter set unchanged. Visibility uses the existing settings drawer.
