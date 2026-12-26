# Common schema-driven admin UI — mandatory module contract

Status: OWNER REQUIRED / staged adoption in progress. Applies to every new module and every update to an existing Free or Pro module.

## Required engineering sequence
Audit the existing Free/Pro implementation before changing UI: shared components, CPT/Taxonomy listing and editor, forms, tables, filters, search, pagination, dialogs/drawers, tokens, API/Abilities/Policy, storage/revisions, validation, state, preferences and distribution dependencies. Document reusable seams and duplicates with file references. Extend existing components before introducing another abstraction. Never rewrite blindly.

## Visual contract
Approved CPT UI is the visual baseline, including listing, settings drawer and CPT UI JSON import modal. Preserve DOM contracts and approved colors, typography, spacing, controls, row actions, headers/footers, alignment, responsive behavior and light/dark modes. This is architecture work, not redesign. Capture controlled before/after screenshots and run meaningful visual regression checks; record fixture, viewport, theme and differences. Do not claim visual equivalence from compilation or unrelated E2E success.

## Shared framework
Free owns the reusable UI core; Pro registers extensions through compatible public contracts without copying core UI/CSS or moving paid business logic into Free. Extend existing CPT/Taxonomy Create/Edit and shared table/lifecycle toolkit.
Use versioned, validated JSON-compatible schemas for listing, editor and settings. Resolve trusted component, cell, filter, action, validation, data-source and import/export adapter IDs through registries. Stored JSON must never contain callbacks, executable JavaScript or raw components.
Schemas describe labels, descriptions, defaults, options, permissions, conditions, ordering and settings. Keep schemas, user preferences, module data and executable business logic distinct.
One shared state/implementation must serve top/bottom search, filters, sorting, selection, bulk actions and pagination. Reject stale responses and retain confirmed state on failure.
Generate drawer columns from columns and filters from filters; required columns cannot be hidden. Preserve user/module/site preferences across new schema entries and provide Reset to Default.
Centralize field and cell formatting, approved date/time output, empty values, badges, links, tooltips and copy feedback. Implement only component types required by real module behavior.
Reuse common modal, drawer, confirmation, feedback, validation, revision and import/export UI, with module adapters for formats and behavior.

## Every module or option lifecycle
Before a new field/filter/cell/action: locate existing functionality, configure or extend it, then register reusable additions centrally and document their contracts.
Complete Render → Edit → Validate → Save → Retrieve → Display → Execute applicable behavior → Reset/Delete, including backend permission checks, sanitization, storage, defaults, revisions, cache invalidation and backward compatibility. No placeholders or nonfunctional options.
Unique functionality uses documented extension points. Existing module capabilities and stored records must remain intact. No unnecessary tables or destructive migrations.
Snippet saving/import must not activate executable code; execution requires independent server authorization and safeguards.

## Delivery order and acceptance
Audit and standardize existing contracts/registries → shared listing/editor → CPT/Taxonomy preservation and integration → Custom Code → Admin Columns → Fields/Groups and remaining modules. Custom Code has priority among active new modules.
While one lane's CLI/CI runs, continue independent work. Investigate and repair failures before promotion. Merge only after required checks/reviews/policies; never bypass protection.
Each milestone includes focused GitHub commits, incremental changelog, practical schema/component docs, relevant unit/integration/E2E and visual/compatibility evidence, safe migration notes, durable checkpoint and truthful README progress.
Report repository/branch/PR/commit/checks/merge status, component reuse and test status, module capability matrix, database changes, removed duplication, visual results, errors, pending tasks and next priority. Unverified work remains unverified.

## Initial configuration example
```json
{"schemaVersion":1,"id":"custom-code","type":"listing","columns":[{"key":"name","type":"title","label":"Name","required":true},{"key":"language","type":"badge","label":"Language","visible":true}],"filters":[{"key":"language","type":"select","label":"Language","options":{"source":"supportedLanguages"}}],"rowActions":[{"action":"trash","label":"Move to Trash","variant":"danger","permission":"delete","confirmation":true}],"dataSource":{"id":"custom-code.list"}}
```
This example defines the intended contract; registry availability and runtime integration must be verified before use. It is not evidence that the framework is implemented.

## Implemented first extension: required listing columns

The existing `TableOptions.columns` contract accepts `required?: boolean`. Required columns remain visible even when older saved preferences hide them and have no visibility toggle. The legacy `name` column remains required for compatibility. Example: `{ key: 'target', label: 'Target', visible: true, required: true }`. This extends the existing table renderer without a new layout or CSS. Runtime and visual verification remain pending on this PR.

## Active execution order and completion evidence

1. Complete Common UI first, including CPT and Taxonomy functional and visual regression evidence. Then close Custom Code: use the shared CPT listing and BuilderEditorScreen configuration; finish each required field's render/edit/validate/save/read/display/delete lifecycle, execution safeguards and revisions. Capture before/after CPT comparison for list, editor, modal/drawer, responsive and dark mode states.
2. Only after the Custom Code acceptance evidence is recorded, migrate Admin Columns form and listing through existing Free shared components. Preserve Pro ownership, saved-view revisions, preview and permissions.
3. Continue to Fields/Groups and other modules in dependency order. Do not label a partial adapter as a finished module.

While CLI/CI runs, continue independent code work; on failure repair that head and rerun. Missing local tooling is an environment recovery task; keep preparing verified changes and do not ask the owner for routine choices. Before any code push run the required local gate in a capable checkout. Report exact tests and visual evidence; do not infer visual parity from compilation.

## Listing controls v1

Call wpessentialUi.listingOptions with a validated listing object and supply rowSelector and trusted lifecycle adapters separately to enhanceTable. Example input:

```json
{"schemaVersion":1,"id":"books","type":"listing","itemsLabel":"Books","perPage":20,"columns":[{"key":"count","label":"Count","visible":true,"sort":"number"}],"filters":[{"key":"count","type":"select","label":"Count","visible":false}]}
```

Sort accepts text or number. Filters reference column keys and support select (optional split), date and dateRange. Each date control is unique. The existing drawer consumes visibility defaults. Keep persisted column positions stable for legacy index preferences. Run node tests/listing-options.mjs on Node 24.

## Shared bulk action adapters

Use the existing enhanceTable bulk adapter for local and remote tables. CPT and Taxonomy share builderListing. Keep executable handlers in trusted code outside the listing JSON.

```ts
bulk: {
    actions: BULK_ACTIONS,
    idOf: row => row.dataset.wpeRowId ?? '',
    eligible: row => row.dataset.wpeExisting !== '1',
    canApply: lifecycleActionApplies,
    run: async (action, ids) => { await lifecycle(action, ids); }
}
```

The header and footer reflect partial selection among visible eligible rows. The dispatcher checks the current menu and row eligibility again and sends distinct nonempty IDs. Return the full operation promise so both controls stay disabled until completion. Reject on failure to show the shared warning. Refresh authoritative rows after partial writes. Server-side authorization and validation remain mandatory.

## Shared editor visibility

Use the existing BuilderEditorSchema visibility property on sections and fields. The renderer encodes it as data-wpe-visibility. The same evaluator governs CPT and Taxonomy. Other editors can call window.wpessentialUi.bindSchemaVisibility(form) after mounting and again after inserting controls. Rebinding refreshes the current form without adding listeners.

```json
{"all":[{"field":"enabled","values":[true]},{"any":[{"field":"target","values":["post","page"]},{"field":"note","values":["show"]}]}]}
```

Field IDs resolve inside the form. Checkbox and radio IDs match checked booleans. Inputs and textareas match strings. A multi-select matches any selected option. Ancestor conditions must also match. Each rule allows 128 nodes and eight nesting levels below the root. Invalid branches hide the target even in an any group. Keep authorization, save validation and sanitization in the module. Hiding a field does not clear its value.

## Conditional requirements

Use `requiredWhen` on a builder input, select or textarea with the same JSON condition syntax as visibility. Example field configuration:

```json
{"id":"detail","label":"Detail","type":"textarea","requiredWhen":{"field":"enabled","values":[true]}}
```

BuilderEditorSchema emits data-wpe-required-when. The shared binder updates native required validation and the existing label marker on input, change and reset. A static required attribute takes precedence while visible. A schema-hidden field or section suspends required validation without erasing values. Rebind after programmatic changes. This is a client-side presentation rule. Enforce business requirements separately in server validation, including for AJAX saves.

## Field availability

Use the same condition syntax for enabledWhen and disabledWhen on input, textarea and select controls.

```json
{"id":"detail","type":"textarea","label":"Detail","enabledWhen":{"field":"advanced","values":[true]},"disabledWhen":{"field":"locked","values":[true]}}
```

BuilderEditorSchema emits data-wpe-enabled-when and data-wpe-disabled-when. When both are present, enabling must match and disabling must not match. Malformed JSON disables the control. Initial disabled attributes and unmet hard dependencies take precedence. Soft dependencies only explain the relationship. Changes and resets reevaluate the rules without clearing values. Native FormData omits disabled controls. Module adapters must preserve omitted values as appropriate and enforce authorization independently.

## Shared record actions

Use `wpessentialUi.rowActions(record, ['edit', 'duplicate', 'trash'])` to limit the standard row menu to an approved set. Omit the second argument for the full CPT and Taxonomy menu. IDs are filtered in standard display order. Unknown IDs cannot add handlers.

Use `canRunLifecycle(action, record)` for data and `lifecycleActionApplies(action, row)` after markRow. Both use the same state rules as runLifecycle. Supported mutation IDs are publish, disable, lock, unlock, trash, restore, delete and duplicate. Edit is navigation only. The duplicate button retains its dedicated event attribute. Pass trusted send and duplicate adapters and enforce module permissions on the server. A menu allowlist controls presentation only.

## Reviewed JSON draft imports

Use the existing CPT adapter in admin-ui/src/cptui-import.ts as a working example. Call window.wpessentialUi.bindJsonDraftImport(trigger, config, request, openEditor). Supply a unique lowercase ID, title, description, sourceLabel, validMessage, readyMessage and formattedMessage as text. Keep both functions in trusted module code.

The preview adapter receives false and a source string in the payload. Return a report such as `{"valid":true,"source_hash":"server-issued-hash"}`. On confirmation the adapter receives true and the reviewed source, source_hash and confirmed flag. Return a definition with a string ID and draft status. Reauthorize and revalidate on the server. No activation is performed by the dialog.

Taxonomy retains its inline preview and revision-safe update controls. It shares the preview guard with the dialog. Source edits invalidate pending results, including edits that return to the original text. The taxonomy adapter also checks the target ID and revision.

## Shared export preview

CPT and Taxonomy use showExportPreview for their saved PHP revisions. The adapter owns the authorized request, PHP highlighting and email action. Pending requests cannot be submitted twice. A response for a different editor ID or revision is ignored.

For an authorized JSON export, pass the original server JSON string and a presentation config to the Free UI API.

```js
window.wpessentialUi.showJsonExport(button, {
  id: 'books-export', title: 'Export books',
  description: 'Saved definitions', filename: 'books.json'
}, responseText);
```

The shared dialog validates an object or array and keeps the original source for preview, copy and download. Filename stems accept letters, digits, underscores and hyphens, starting with a letter or digit. The object URL is released on close. Modules must provide their own permission-checked export adapters and omit secrets. This helper does not serialize form state or add a new endpoint.

## CPT and Taxonomy registration JSON v1

Export JSON beside Export PHP code requests the last saved registration through the same nonce-protected, capability-checked export ability. The additional request property is `format: "json"`. Both formats use the same server projection, portability restrictions, revision comparison and warnings. Neither format saves or publishes a definition.

Example document shape for a saved post type:

```json
{"schemaVersion":1,"kind":"post_type","key":"book","revision":3,"arguments":{"public":true},"warnings":[]}
```

Taxonomies use kind taxonomy and add objectTypes. This is a portable registration snapshot. It omits internal IDs, revision history and editor state. It is distinct from the third-party CPT UI import format. Consumers must review warnings before reuse.

## Native registration re-import

Paste a WPEssential registration v1 document into the existing CPT or Taxonomy import surface. The server checks the format, target kind and supported arguments before normal module validation. Preview is read-only. CPT requires confirmation of the exact source hash and creates drafts only. Taxonomy supports draft creation and same-key updates with the current local revision. The exported revision is metadata and never authorizes an overwrite.

Use portable registrations with no warnings. Review nonportable provider settings on the source site before exporting. Callback fields, unrecognized arguments and incompatible formats block the import. Standard WordPress controller classes map to trusted provider IDs. This transfers registration settings, not content, local permissions, publishing status or history. Existing CPT UI imports retain their legacy mapper.

## Builder visual checks

The packaged CPT and Taxonomy suites share tests/e2e/specs/support/builder-visual.mjs. The existing Playwright report contains before and after PNG attachments. At 1440px light and 390px dark, compare the listing after closing settings, the drawer after reopening, the editor heading after exiting wizard mode and the CPT import dialog after discarding text. Capture the wizard for review. The helper uses the existing body theme classes without saving a preference.

These are same-build interaction comparisons. A separate review against approved historical screenshots is still needed for cross-version design acceptance.

## Pinned frontend comparison

The shared Playwright helper compares current packaged pages to frontend sources from fffb44bc09b8040db8c85e14a812fa795c8d04d7 (the listing reset milestone). It requires full Git history, tar and the locked root npm dependencies. It builds in a temporary directory, substitutes only main/ui JavaScript and CSS for the reference navigation and restores normal requests for the candidate. Both pages use the current WordPress backend. Exact PNG comparisons cover the list, settings drawer, heading, basic fields, wizard and CPT JSON editor. The report retains both images for each pair.

This checks frontend drift from a historical repository version. It does not compare historical PHP output, the new export button, revised modal help copy or external approval screenshots.

### Live builder controls

The interaction suite checks the unmodified export tools for CPT and Taxonomy in desktop light and mobile dark mode. Both export actions require a saved record. Their boxes must stay within the viewport horizontally and must not overlap. The whole tools panel must return to its original appearance after leaving wizard mode.

CPT import coverage checks the native format help, disabled empty controls, formatting, and dialog reset after closing. These captures complement the historical comparisons, which intentionally normalize the sidebar and help copy. They do not establish external design approval.

Each core connection test starts a new Playground database because the account screen may invalidate its seeded login.

### Sorting in shared listings

Declare sortable columns through the existing listing schema. Both controls use one sort handler. Changing direction or column starts the first page or initial infinite-scroll window. The header owns aria-sort. The generated footer button mirrors the active direction through data-wpe-sort and aria-description. No additional preferences or adapter fields are needed.

### Shared filter visibility and keyboard behavior

Hiding a listing filter discards its pending and applied values. Only visible controls contribute to the next Filter action, including remote requests. For example, hiding On date removes both the displayed date and the ISO date key. Showing it again starts empty. Reset to Default restores configured visibility without changing stored records.

Escape dismisses the single date month chooser before the calendar and returns focus to its trigger. Escape in the settings drawer returns focus to Table settings. Date range clearing uses the same time defaults for manual clearing and visibility changes.

### Minute precision date cells

Use `{ key: 'created_at', label: 'Created At', type: 'datetime-minute', visible: false }` for an ISO or SQL timestamp supplied in display time. The registered renderer retains the supplied year through minute, replaces the ISO T separator with a space and uses the common empty marker. It performs no timezone conversion. CPT and Taxonomy retain their existing precision.

Custom Code now resolves select, date, date range and numeric range filters and sort controls through listingOptions. Remote adapters continue to allowlist request fields.

## Public builder v1 for compatible add-ons

The Free UI entry publishes `window.wpessentialUi.builderV1`. Keep the previous add-on path when this property is absent. Register adapters in trusted code only. Permissions and revisions must still be checked by the module on the server.

```js
const api = window.wpessentialUi?.builderV1;
if (api?.version === 1) {
  api.bindListing(table, {schema: listingSchema, options: {rowSelector: 'tbody > tr[data-view]'}});
  api.bindBuilderWorkspace(form, {prefix: listingSchema.id, basics: description});
  const session = api.editorSession(editor, () => JSON.stringify(readFields()));
  // After the host has loaded and normalized an authorized record:
  session.capture();
  api.bindEditorWorkflow(form, {
    run: api.editorRunner(editor, showNotice),
    prepare: readFields,
    validate: validateFields,
    save: async fields => {
      await saveAndVerifyRevision(fields);
      session.capture();
    },
  });
  cancel.addEventListener('click', async () => {
    if (await session.allowDiscard()) {
      session.close();
      showListing();
    }
  });
}
```

Bind once per form, outside the row-open handler. Call capture after each successful load and close before removing the editor. Disable mutations while saving. The snapshot must describe editable module values only. An outstanding confirmation is refused if the draft changes. A dirty session forces normal browser navigation so beforeunload can protect changes across independently bundled screens.

ConfiguredBuilder supports optional permissions.create and permissions.edit (literal booleans). Omission preserves existing behavior. An explicit permissions map denies missing actions. Setting editable to false on an authorized record removes its Edit action without changing other rows or Create. Do not send unauthorized field values to the browser.

CPT and Taxonomy use the registration binding. Managed Custom Code and configured modules use the schema listing binding. All four paths share workspace and workflow implementations. Pro Admin Columns and Fields must opt in separately, retaining their own repositories, lifecycle checks, preview and licensing.

On screens loading only the Free UI asset, render ConfiguredBuilder markup inside the admin screen. Existing builders mount on DOM ready and in-place navigation. For dynamically inserted markup, call `api.mount(container)` on its parent after registering trusted adapters via `api.registerBuilderControl('vendor:control', adapter)`. Repeating the call skips mounted roots. Without create permission the server omits the Add button. Read-only record projections are limited to the declared listing columns, including columns users can toggle. Never declare sensitive fields as listing columns.

## Shared editor panels for add-ons

Use the optional mountEditor binding once on an existing form. The host owns the data contract, authorized requests and capability checks. Controls are moved intact. Omit unsupported commands, history, restore or transfer adapters. Never resolve functions from JSON.

```js
const api = window.wpessentialUi?.builderV1;
api?.mountEditor?.(form, {
  prefix: 'books', title: 'Book', controls: [save, cancel], settings: [status],
  current: () => id ? {id, revision} : null,
  read: collectValues, snapshot: () => JSON.stringify(readRawControls()),
  history: before => authorizedGet({id, history_before: before}),
  restore: loadUnsavedValues,
  commands: [{label: 'Validate', available: canValidate, run: validateDraft}],
  transfer: {copy: assignNewKey, preview: validateNewDraft, create: createDraft, created: refreshListing}
});
```

Return only id and revision from current. Dispatch wpe:builder-loaded after changing records. The host must authorize the entire record before calling EditorRevisionPage::read. The cursor is exclusive. The revision log shows at most five snapshots per page. Restore replaces editor values while retaining the current identity, lifecycle and optimistic revision. Saving remains explicit. A missing actor displays as unknown. No historical attribution is fabricated.

Transfer JSON contains format (wpessential. plus prefix), version 1 and payload. This is an editor template, separate from row exports or full backups. Preview returns the exact normalized payload to create. The create adapter must reject duplicate keys, enforce draft status and return {definition: {id, status: 'draft'}}. Never pass a target ID on creation.

During module registration call registerEditorType on the persistent repository with the module's owner integer and canonical type string. This enables future revision writes on tracking-enabled sites. The first update of an older record also archives its previous state. Reading history never writes or reconstructs missing entries.
