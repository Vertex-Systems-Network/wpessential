# Shared local tables

Use `starts: news` or `ends: draft` against the full searchable row. Use `phrase: all: news` for a literal search including an operator. Remote providers retain their query syntax. Numeric sorts keep missing and nonnumeric values last in both directions. Existing table configurations require no migration.

On a table inside `.wpe-ui`, set `id="wpessential-grants-table"` and `data-wpe-listing-schema` to the HTML-escaped JSON representation of `{"schemaVersion":1,"id":"grants","type":"listing","itemsLabel":"Roles","perPage":20,"columns":[{"key":"role","label":"Role","visible":true,"required":true,"sort":"text"}]}`. Mark every data row with `data-wpe-native-row`. Header and body widths must match. Forms continue to submit through their existing owner.
