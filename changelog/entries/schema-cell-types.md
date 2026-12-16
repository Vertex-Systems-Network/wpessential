# Schema-selected cell renderers

- Extend validated V1 column configuration with renderer type and accessible copy context.
- Route Custom Code shortcode cells through the common schema lookup and remove its dedicated shortcode cell function.
- Add positive/negative schema browser coverage and contract documentation. CI verification pending.

- Fix exact-optional-property TypeScript compatibility by omitting absent copy labels instead of passing undefined. Required typecheck/browser rerun pending.

- Integrate schema-ordered cell rendering, source-owned status/select/range/date/sort configuration, and key-based filter/sort request mapping in one listing batch. Preserve default order, labels and settings preference identity; reject unknown referenced columns.
- Remove duplicated cell order and numeric filter/sort offsets from the module adapter. Existing browser/WordPress integration checks must verify this combined revision; visual comparison remains pending.
