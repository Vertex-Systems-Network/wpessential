# Managed Custom Code draft editor

The Custom Code screen now renders a managed draft form with the existing `BuilderEditorScreen` used by CPT and Taxonomy. Its fields come from `CustomCodeEditorConfig::make()`; the renderer owns field markup, labels and section layout. The Custom Code adapter owns request mapping and persistence.

The authenticated `custom-code.editor` update route requires `unfiltered_html` and a scoped nonce. `read` returns only the editable record fields, including source, to authorized users. `save` accepts name, description, language, source code, priority and hook location. It creates drafts only; editing is restricted to unlocked draft/inactive records and requires the current revision. The repository records a new immutable revision and rechecks the expected revision under its transaction row lock. Tags, shortcode key, original author, imported legacy record and execution status are preserved on edit. Client-supplied status, author, id on create, and lock data do not change these server-owned values.

## Draft targeting

The editor saves optional device IDs in `breakpoint_ids` and page selection in `display_rules`. Omitting either property on update preserves its stored value. An empty device list means all devices. The editor offers mobile, tablet and desktop. Additional stored breakpoint IDs appear only while their draft is open and remain selected until explicitly removed. The server accepts up to 20 lowercase alphanumeric, underscore or hyphen identifiers of 1–64 characters.

Conditions are `all`, `front` and `pages`. Only `pages` accepts page IDs and requires 1–500 positive integers within JavaScript’s safe integer range. Explicit null values are rejected instead of defaulting to all pages or areas. The editor accepts comma-separated decimal IDs and the server removes duplicates. Scopes are `all`, `public`, `admin` and `login`. The server sets schema version 1, source `managed` and `inert` to true. Saving never enables execution.

The source textarea reuses WordPress's enqueued code editor settings where a compatible mode exists, otherwise remains a plain textarea. A failed save keeps the form open with a visible error. The managed table refreshes only after the save response is validated.

Managed drafts do not run. The existing option continues to own execution. The second editor and migration controls have been removed from the screen. This milestone does not activate PHP, migrate existing legacy rows, delete records or cut over runtime. Full create/edit browser fixtures, before/after screenshot comparison and exact-head CI are acceptance gates.

### Shared editor state

The managed form binds the Free schema visibility and required-field rules after populating controls. Reset to Default restores the open revision or the unsaved create defaults including CSS, priority 10 and the before-header hook. Reset makes no server request. The hidden identity and revision fields reflect the loaded model. Save uses the adapter's original model for concurrency checks.

The form stays inert during reads and writes. A successful create must return a new unlocked draft at revision 1. An update must return the same unlocked record at the next revision. Unexpected responses keep the editor open. The packaged browser test exercises the real WordPress page with an inactive CSS draft.

WordPress Playground uses SQLite, where managed persistence is unavailable. The browser test mounts production editor markup with an isolated transport fixture. The WordPress AJAX integration separately exercises the actual database repository, nonce, update, stale revision and subscriber denial paths.

## Unsaved changes

The editor compares current fields, CodeMirror source and targeting against the last loaded or reset values. Cancel, Add and row editing ask before replacing changed values. Escape keeps the draft. Navigation uses the browser warning while the editor has changes. Reset asks before discarding edits and restores the loaded revision or creation defaults on confirmation. Keeping edits returns focus to the triggering control. No additional data is stored.

## Shared views

Custom Code passes its listing schema, remote page provider and lifecycle actions into builderListing. The same workspace and wizard used for CPT and Taxonomy bind the canonical form. Draft-only configuration keeps the real save/reset controls and revision number, without publishing, history or export operations that are unavailable for managed drafts. The list and editor are mutually exclusive views. The wpe-snippet query parameter selects new or an existing ID. All snippets returns to the original list and its filters. The existing storage and execution paths are unchanged.
