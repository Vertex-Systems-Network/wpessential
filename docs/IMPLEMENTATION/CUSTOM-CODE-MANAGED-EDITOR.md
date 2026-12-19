# Managed Custom Code draft editor

The Custom Code screen now renders a managed draft form with the existing `BuilderEditorScreen` used by CPT and Taxonomy. Its fields come from `CustomCodeEditorConfig::make()`; the renderer owns field markup, labels and section layout. The Custom Code adapter owns request mapping and persistence.

The authenticated `custom-code.editor` update route requires `unfiltered_html` and a scoped nonce. `read` returns only the editable record fields, including source, to authorized users. `save` accepts name, description, language, source code, priority and hook location. It creates drafts only; editing is restricted to unlocked draft/inactive records and requires the current revision. The repository records a new immutable revision and rechecks the expected revision under its transaction row lock. Targeting, tags, shortcode key, original author, imported legacy record and execution status are preserved on edit. Client-supplied status, author, id on create, lock and targeting data do not change these server-owned values.

The source textarea reuses WordPress's enqueued code editor settings where a compatible mode exists, otherwise remains a plain textarea. A failed save keeps the form open with a visible error. The managed table refreshes only after the save response is validated.

Managed drafts do not run. The existing Site Tools Kit editor and legacy option continue to own execution. This milestone does not activate PHP, migrate existing legacy rows, delete records or cut over runtime. Full create/edit browser fixtures, before/after screenshot comparison and exact-head CI are acceptance gates.

### Shared editor state

The managed form binds the Free schema visibility and required-field rules after populating controls. Reset to Default restores the open revision or the unsaved create defaults including CSS, priority 10 and the before-header hook. Reset makes no server request. The hidden identity and revision fields reflect the loaded model. Save uses the adapter's original model for concurrency checks.

The form stays inert during reads and writes. A successful create must return a new unlocked draft at revision 1. An update must return the same unlocked record at the next revision. Unexpected responses keep the editor open. The packaged browser test exercises the real WordPress page with an inactive CSS draft.

WordPress Playground uses SQLite, where managed persistence is unavailable. The browser test mounts production editor markup with an isolated transport fixture. The WordPress AJAX integration separately exercises the actual database repository, nonce, update, stale revision and subscriber denial paths.
