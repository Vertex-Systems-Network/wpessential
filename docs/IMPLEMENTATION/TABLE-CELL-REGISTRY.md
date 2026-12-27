# Shared table cell registry

`renderTableCell({ key, type, copyLabel? }, value)` resolves `text` and `copyable` renderers. Unknown IDs fall back to safe text. `registerCellRenderer(id, renderer)` accepts trusted source extensions and rejects duplicate IDs; executable functions never belong in JSON. Custom Code now consumes both renderers with existing markup and shortcode-copy feedback. Other cell types remain pending. No CSS or database changes.
