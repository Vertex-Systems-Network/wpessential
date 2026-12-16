# Managed Custom Code draft editor

The Custom Code screen now renders a managed draft form with the existing `BuilderEditorScreen` used by CPT and Taxonomy. Its fields come from `CustomCodeEditorConfig::make()`; the renderer owns field markup, labels and section layout. The Custom Code adapter owns request mapping and persistence.

The authenticated `custom-code.editor` update route requires `unfiltered_html` and a scoped nonce. `read` returns only the editable record fields, including source, to authorized users. `save` accepts name, description, language, source code, priority and hook location. It creates drafts only; editing is restricted to unlocked draft/inactive records and requires the current revision. The repository records a new immutable revision and rechecks the expected revision under its transaction row lock. Targeting, tags, shortcode key, original author, imported legacy record and execution status are preserved on edit. Client-supplied status, author, id on create, lock and targeting data do not change these server-owned values.

The source textarea reuses WordPress's enqueued code editor settings where a compatible mode exists, otherwise remains a plain textarea. A failed save keeps the form open with a visible error. The managed table refreshes only after the save response is validated.

Managed drafts do not run. The existing Site Tools Kit editor and legacy option continue to own execution. This milestone does not activate PHP, migrate existing legacy rows, delete records or cut over runtime. Full create/edit browser fixtures, before/after screenshot comparison and exact-head CI are acceptance gates.
