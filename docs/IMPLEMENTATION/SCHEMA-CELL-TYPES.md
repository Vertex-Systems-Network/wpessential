# Schema cell types

V1 listing columns optionally declare `type` (trusted renderer ID) and `copyLabel` (accessible copy context). Both are runtime validated and preserved in detached output. Missing types default to text; syntactically valid unregistered IDs use the registry safe-text fallback. Custom Code declares its shortcode column as `type: 'copyable', copyLabel: 'shortcode key'`; all cells use the same configuration lookup. No database changes or CSS changes. Browser validation pending.
