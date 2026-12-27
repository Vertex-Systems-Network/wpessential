# Shared CPT and Taxonomy editor schema

Both module configuration arrays are normalized by `BuilderEditorSchema::screen()` and rendered by `BuilderEditorScreen`. A module supplies data and persistence adapters; it must not create another field layout, label presentation binder, or renderer.

An ordinary option uses this array vocabulary (equally representable as JSON):

```json
{
  "type": "select",
  "id": "example-mode",
  "label": "Mode",
  "description": "Choose how this option behaves.",
  "options": { "": "Default", "true": "Yes", "false": "No" },
  "selected": "",
  "attributes": { "data-example-field": "mode" },
  "visibility": { "field": "example-enabled", "values": [true] }
}
```

`help` and `choices` are accepted as legacy constructor aliases and normalized to `description` and `options`; the canonical configuration contains no such aliases. Existing input IDs, adapter attributes, option values, order and section tiers are retained. Groups use `type: group` with `fields`. Compound controls use shared widget types (`editor-supports`, `icon-picker`, `assignments`). Section data owns the title, description, fields and tier. Declarative visibility uses the same evaluator for sections and individual fields; false hides the option without changing its saved value.

`BuilderEditorSchema::labels()` builds the same automatic-generation select and label input rows for both modules. Module data provides only IDs, label keys/text, generation families and adapter attributes. `labelEditor` config identifies the plural, singular, automatic and hierarchy controls plus a template set. The renderer emits escaped JSON metadata; `core/builder-labels.ts` binds it once through the shared workspace. Both modules use actual generated values, the same accessible state, counters and section-wide Regenerate/Reset controls. There is no separate Taxonomy placeholder mode or per-field action generator.

Regenerate fills missing labels and refreshes generated labels; explicit overrides remain explicit, including text identical to a template. Reset restores the configured defaults. Hierarchical/flat/WordPress-only label families remain module data. Generated values are omitted from saved label overrides. Taxonomy's adapter retains omitted/true/false automatic-label payload semantics and imported explicit labels; CPT retains its tri-state serializer. WordPress registration and persistence are intentionally module-owned.

Validation commands: `node tools/admin/test-builder-schema.mjs`, `npm run typecheck`, `npm run lint:js`, `npm run lint:css`, `npm run build:admin`. PHP renderer contracts are in `tests/Unit/Platform/Admin/Ui/BuilderEditorScreenTest.php`; browser coverage includes both editor suites and Taxonomy label authoring. A local model check does not substitute for rendered browser verification.
