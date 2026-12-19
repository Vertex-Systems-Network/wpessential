import assert from 'node:assert/strict';
import { buildSync } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

// Test the actual common binder and persistence adapter without a browser dependency.
const temp = mkdtempSync(path.join(tmpdir(), 'wpe-schema-'));
const require = createRequire(import.meta.url);
class Element extends EventTarget {
  constructor() { super(); this.dataset = {}; this.attributes = {}; this.parentElement = null; }
  setAttribute(key, value) { this.attributes[key] = value; }
  getAttribute(key) { return this.attributes[key] ?? null; }
  after() {}
}
class Input extends Element {
  constructor(value = '') { super(); this.value = value; this.checked = false; this.type = 'text'; this.readOnly = false; }
}
class Select extends Input {}
class Form extends Element {
  constructor(config, controls, labels) { super(); this.dataset.wpeLabelConfig = JSON.stringify(config); this.controls = controls; this.labels = labels; }
  querySelector(selector) { return selector.startsWith('#') ? this.controls[selector.slice(1)] ?? null : null; }
  querySelectorAll(selector) { return selector.includes('label-key') ? this.labels : []; }
}
globalThis.HTMLInputElement = Input;
globalThis.HTMLSelectElement = Select;
globalThis.HTMLDetailsElement = class extends Element {};
globalThis.CSS = { escape: (value) => value };
function changed(form, control) {
  const event = new Event('change');
  Object.defineProperty(event, 'target', { value: control });
  form.dispatchEvent(event);
}
let active;
globalThis.document = {
  createElement: () => new Element(),
  getElementById: (id) => active?.controls[id] ?? null,
  querySelectorAll: () => active?.labels ?? [],
};
try {
  for (const [name, entry] of Object.entries({ snippets: 'core/custom-code-listing-schema', listing: 'core/listing-schema', cells: 'core/table-cell', labels: 'core/builder-labels', visibility: 'core/builder-schema', adapter: 'taxonomy-labels' })) {
    buildSync({ entryPoints: [`admin-ui/src/${entry}.ts`], outfile: path.join(temp, `${name}.cjs`), bundle: true, platform: 'node', format: 'cjs', logLevel: 'silent' });
  }
  const { customCodeListingSchema } = require(path.join(temp, 'snippets.cjs'));
  const { listingOptions } = require(path.join(temp, 'listing.cjs'));
  const { renderTableCell } = require(path.join(temp, 'cells.cjs'));
  const snippets = JSON.parse(JSON.stringify(customCodeListingSchema));
  for (const columns of [snippets.columns, [...snippets.columns].reverse()]) {
    const config = listingOptions({ ...snippets, columns });
    const key = (control) => columns[control.column].key;
    assert.deepEqual(config.filters.map(key), ['language', 'hook_location']);
    assert.deepEqual(config.filters.map(control => control.key), ['language', 'hook_location']);
    assert.equal(config.filters[0].values.find(choice => choice.value === 'php').label, 'PHP');
    assert.equal(key(config.dateFilter), 'date');
    assert.equal(key(config.dateRange), 'date');
    assert.equal(config.dateRange.visible, false);
    assert.equal(key(config.ranges[0]), 'priority');
    assert.deepEqual([config.ranges[0].min, config.ranges[0].max], [0, 1000]);
    assert.deepEqual(Object.fromEntries(config.sortable.map(control => [key(control), control.numeric])), { name: false, priority: true, date: false });
    for (const column of columns.filter(item => ['date', 'created_at'].includes(item.key))) {
      const cell = renderTableCell(column, '2026-12-19T08:15:34.000000');
      assert.equal(cell.dataset.wpeColumn, column.key);
      assert.equal(cell.textContent, '2026-12-19 08:15');
      assert.equal(renderTableCell(column, '').textContent, '—');
    }
  }
  const { bindBuilderLabels } = require(path.join(temp, 'labels.cjs'));
  const { schemaVisible } = require(path.join(temp, 'visibility.cjs'));
  const { setTaxonomyLabels, collectTaxonomyLabels } = require(path.join(temp, 'adapter.cjs'));
  for (const templates of ['cpt', 'taxonomy']) {
    const automatic = new Select('');
    const hierarchy = new Input(); hierarchy.type = 'checkbox';
    const missing = new Input(); missing.id = 'missing'; missing.dataset.wpeLabelKey = 'menu_name';
    const custom = new Input('Custom title'); custom.id = 'custom'; custom.dataset.wpeLabelKey = 'add_new_item';
    const parent = new Input(); parent.id = 'parent'; parent.dataset.wpeLabelKey = 'parent_item_colon'; parent.dataset.wpeLabelGeneration = 'hierarchical';
    const config = { plural: 'plural', singular: 'singular', automatic: 'automatic', hierarchical: 'hierarchical', templates };
    const form = new Form(config, { plural: new Input('Books'), singular: new Input('Book'), automatic, hierarchical: hierarchy }, [missing, custom, parent]);
    active = form;
    bindBuilderLabels(form);
    assert.equal(form.dataset.wpeLabelsBound, '1');
    assert.equal(missing.value, 'Books');
    missing.value = '';
    form.dispatchEvent(new Event('wpe:labels-regenerate'));
    assert.equal(missing.value, 'Books');
    assert.equal(custom.value, 'Custom title');
    assert.equal(parent.value, '');
    hierarchy.checked = true;
    hierarchy.parentElement = form;
    changed(form, hierarchy);
    assert.equal(parent.value, 'Parent Book:');
    automatic.value = 'false';
    changed(form, automatic);
    assert.equal(missing.value, '');
    assert.equal(custom.value, 'Custom title');
    automatic.value = '';
    form.dispatchEvent(new Event('wpe:labels-reset'));
    assert.equal(custom.value, 'Add New Book');
    assert.equal(custom.dataset.wpeAuto, '1');
    const option = new Element(); option.parentElement = form;
    option.dataset.wpeVisibility = JSON.stringify({ field: 'hierarchical', values: [true] });
    assert.equal(schemaVisible(option, form), true);
    hierarchy.checked = false;
    assert.equal(schemaVisible(option, form), false);
    option.dataset.wpeVisibility = '{invalid';
    assert.equal(schemaVisible(option, form), false);
    const off = { field: 'hierarchical', values: [false] };
    const on = { field: 'hierarchical', values: [true] };
    const matches = rule => {
      option.dataset.wpeVisibility = JSON.stringify(rule);
      return schemaVisible(option, form);
    };
    assert.equal(matches({ all: [off, { any: [on, off] }] }), true);
    assert.equal(matches({ all: [on, off] }), false);
    for (const invalid of [
      { any: [off, { handler: 'run' }] }, { all: [] }, { any: [off], all: [off] },
      { ...off, values: [false, null] }, { ...off, handler: 'run' },
      { any: Array(128).fill(off) }, Array(9).fill(0).reduce(rule => ({ all: [rule] }), off)
    ]) assert.equal(matches(invalid), false);
    if (templates === 'taxonomy') {
      form.controls['wpessential-taxonomy-automatic-labels'] = automatic;
      for (const input of form.labels) {
        input.dataset.wpessentialTaxonomyLabelField = input.dataset.wpeLabelKey;
        input.dataset.wpeAuto = '0';
      }
      setTaxonomyLabels({ automatic_labels: false, labels: { menu_name: 'Saved label' } });
      form.dispatchEvent(new Event('change'));
      assert.equal(missing.value, 'Saved label');
      assert.deepEqual(collectTaxonomyLabels(), { automatic_labels: false, labels: { menu_name: 'Saved label' } });
      automatic.value = 'true';
      changed(form, automatic);
      form.dispatchEvent(new Event('wpe:labels-regenerate'));
      assert.deepEqual(collectTaxonomyLabels(), { automatic_labels: true, labels: { menu_name: 'Saved label' } });
    }
    console.log(`${templates}: shared generation/reset/visibility and explicit override preservation PASS`);
  }
} finally { rmSync(temp, { recursive: true, force: true }); }
