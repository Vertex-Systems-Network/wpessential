import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { runCLI } from '@wp-playground/cli';
import { signedInAccountStep } from './support/account-state.mjs';

const pluginDirectory = process.env.WPE_E2E_PLUGIN_DIR;

if (!pluginDirectory) {
  throw new Error('WPE_E2E_PLUGIN_DIR must point to the unpacked WPEssential distributable.');
}

let playground;

// Entrance animations fade colours in; axe must measure the settled page.
test.use({ reducedMotion: 'reduce' });

// axe must measure the settled page: wait for entrance animations (in-app navigation re-runs them).
async function settled(page) {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((animation) => animation.effect?.getTiming().iterations !== Infinity).map((animation) => animation.finished.catch(() => null))));
}

async function visitCore(page, slug) {
  const response = await page.goto(
    `${playground.serverUrl}/wp-admin/admin.php?page=${slug}`,
    { waitUntil: 'domcontentloaded' },
  );

  expect(response?.ok(), `${slug} should return a successful HTTP response.`).toBe(true);
  const root = page.locator('[data-wpessential-surface="core"]');
  await expect(root).toBeVisible();
  return root;
}

async function screenshot(page, name) {
  const directory = path.resolve(process.cwd(), 'test-results', 'core-ui');
  await fs.mkdir(directory, { recursive: true });
  await page.screenshot({ path: path.join(directory, `${name}.png`), fullPage: true });
}

test.beforeAll(async () => {
  playground = await runCLI({
    command: 'server',
    port: 0,
    quiet: true,
    skipBrowser: true,
    mount: [
      {
        hostPath: pluginDirectory,
        vfsPath: '/wordpress/wp-content/plugins/wpessential',
      },
    ],
    blueprint: {
      preferredVersions: {
        php: '8.2',
        wp: '7.1',
      },
      login: true,
      steps: [
        {
          step: 'activatePlugin',
          pluginPath: '/wordpress/wp-content/plugins/wpessential/wpessential.php',
        },
        signedInAccountStep(),
      ],
    },
  });
});

test.afterAll(async () => {
  await playground?.server?.close();
});

test('Dashboard renders inside the toolkit shell', async ({ page }) => {
  await visitCore(page, 'wpessential');

  await expect(page.getByRole('navigation', { name: 'WPEssential', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Everything your WordPress site needs, in one place.', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Active modules', level: 2 })).toBeVisible();
  await screenshot(page, 'dashboard');
});

test('Free module can be switched off and on from the module manager', async ({ page }) => {
  await visitCore(page, 'wpessential-modules');

  const card = page.locator('[data-wpe-module]').filter({ has: page.getByRole('heading', { name: 'Taxonomies' }) });
  const toggle = card.getByRole('switch', { name: 'Turn Taxonomies on or off' });
  await expect(toggle).toHaveAttribute('aria-checked', 'true');

  const url = page.url();
  await toggle.click();
  await expect(page.getByRole('status').filter({ hasText: 'Switched off.' })).toBeVisible();
  expect(page.url(), 'the switch must update in place over AJAX').toBe(url);
  await expect(card.getByRole('switch')).toHaveAttribute('aria-checked', 'false');

  await card.getByRole('switch').click();
  await expect(page.getByRole('status').filter({ hasText: 'Switched on.' })).toBeVisible();
  await expect(card.getByRole('switch')).toHaveAttribute('aria-checked', 'true');

  const premium = page.locator('[data-wpe-module][data-edition="pro"]').first();
  await expect(premium.getByRole('link', { name: 'Premium' })).toBeVisible();
  await screenshot(page, 'modules');
});

test('module overview lists contract options with tier filters', async ({ page }) => {
  await visitCore(page, 'wpessential-module-taxonomies');

  await expect(page.getByRole('heading', { name: /Taxonomies/, level: 1 })).toBeVisible();
  await page.getByRole('tab', { name: /Essential/ }).click();
  await expect(page.locator('[data-wpe-option]:not([hidden])').first()).toHaveAttribute('data-tier', 'Essential');
  await screenshot(page, 'module-taxonomies');
});

test('completed module screens adopt the toolkit shell', async ({ page }) => {
  await page.goto(`${playground.serverUrl}/wp-admin/admin.php?page=wpessential-taxonomy`, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.wrap.wpe-ui .wpe-ui-topbar')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Taxonomies', level: 1 })).toBeVisible();
  await screenshot(page, 'taxonomies-builder');
});

test('Module manager has zero axe violations', async ({ page }) => {
  await visitCore(page, 'wpessential-modules');

  await settled(page);
  const results = await new AxeBuilder({ page }).include('[data-wpessential-surface="core"]').analyze();
  expect(results.violations.map((violation) => violation.id)).toEqual([]);
});

test('WordPress sidebar lists Dashboard and modules; product pages live in the top navigation', async ({ page }) => {
  await visitCore(page, 'wpessential');

  const submenu = page.locator('#toplevel_page_wpessential .wp-submenu');
  for (const name of ['Modules', 'Demo Library', 'Elements', 'Docs', 'Account', 'System Status']) {
    await expect(submenu.getByRole('link', { name, exact: true }), `${name} must not be in the WordPress sidebar`).toHaveCount(0);
  }
  await expect(submenu.getByRole('link', { name: 'Dashboard', exact: true })).toHaveCount(1);
  // AI Connect is a free module: it sits in the sidebar while it is switched on.
  await expect(submenu.getByRole('link', { name: 'AI Connect', exact: true })).toHaveCount(1);
  await expect(submenu.getByRole('link', { name: 'Post Types', exact: true })).toHaveCount(1);
  await expect(submenu.getByRole('link', { name: 'Taxonomies', exact: true })).toHaveCount(1);

  const nav = page.getByRole('navigation', { name: 'WPEssential', exact: true });
  for (const name of ['Dashboard', 'Modules', 'Demo Library', 'Elements']) {
    await expect(nav.getByRole('link', { name })).toBeVisible();
  }
  for (const name of ['AI Connect', 'Account', 'System Status', 'Docs']) {
    await expect(nav.getByRole('link', { name }), `${name} is not a top navigation tab`).toHaveCount(0);
  }

  // Account is an icon beside light/dark with Log in / Register, Docs and System Status.
  const account = page.locator('[data-wpe-account]');
  await account.locator('summary').click();
  for (const name of ['Log in / Register', 'Docs', 'System Status']) {
    await expect(account.getByRole('link', { name })).toBeVisible();
  }
  await page.keyboard.press('Escape');
  await expect(account.getByRole('link', { name: 'Docs' })).toBeHidden();

  // Product pages still open, with the WPEssential sidebar item kept highlighted.
  await visitCore(page, 'wpessential-modules');
  await expect(page.locator('#toplevel_page_wpessential')).toHaveClass(/wp-has-current-submenu|current/);
});

test('top navigation opens screens in place without a page reload', async ({ page }) => {
  await visitCore(page, 'wpessential');
  await page.evaluate(() => {
    window.__wpeSamePage = true;
  });

  const nav = page.getByRole('navigation', { name: 'WPEssential', exact: true });
  await nav.getByRole('link', { name: 'Modules' }).click();
  await expect(page).toHaveURL(/page=wpessential-modules/);
  await expect(page.locator('[data-wpe-module]').first()).toBeVisible();
  expect(await page.evaluate(() => window.__wpeSamePage === true), 'the screen must load over AJAX').toBe(true);
  await expect(nav.getByRole('link', { name: 'Modules' })).toHaveAttribute('aria-current', 'page');

  await page.goBack();
  await expect(page).toHaveURL(/page=wpessential$/);
  expect(await page.evaluate(() => window.__wpeSamePage === true)).toBe(true);
});

test('Dashboard, Modules, Demo Library and Elements switch with React Router, without a reload', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await visitCore(page, 'wpessential');
  await expect(page.locator('[data-wpe-app-root]')).toHaveCount(1);
  // A full page load would drop this marker.
  await page.evaluate(() => {
    window.wpeSameDocument = true;
  });

  const nav = page.getByRole('navigation', { name: 'WPEssential', exact: true });
  await nav.getByRole('link', { name: 'Modules' }).click();
  await expect(page).toHaveURL(/page=wpessential-modules/);
  await expect(page.getByRole('heading', { name: 'Free + Premium modules', level: 1 })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Modules' })).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('[data-wpe-module]').first()).toBeVisible();

  await nav.getByRole('link', { name: 'Elements' }).click();
  await expect(page.getByRole('heading', { name: 'Blocks & widgets', level: 1 })).toBeVisible();
  await page.getByRole('link', { name: /Elementor/ }).first().click();
  await expect(page).toHaveURL(/type=elementor/);
  await expect(page.locator('#wpe-elements-elementor .wpe-ui-option').first()).toBeVisible();

  await nav.getByRole('link', { name: 'Demo Library' }).click();
  await expect(page.getByRole('heading', { name: 'Start from a ready-made site', level: 1 })).toBeVisible();

  await page.goBack();
  await expect(page.locator('#wpe-elements-elementor .wpe-ui-option').first()).toBeVisible();
  await nav.getByRole('link', { name: 'Dashboard' }).click();
  await expect(page.getByRole('heading', { name: 'Everything your WordPress site needs, in one place.' })).toBeVisible();

  expect(await page.evaluate(() => window.wpeSameDocument)).toBe(true);
  expect(errors).toEqual([]);
  await settled(page);
  const results = await new AxeBuilder({ page }).include('[data-wpessential-surface="core"]').analyze();
  expect(results.violations.map((violation) => violation.id)).toEqual([]);
});

test('shared required columns override hidden preferences without resetting optional columns', async ({ page }) => {
  await visitCore(page, 'wpessential');
  await page.evaluate(() => {
    window.userSettings = { ...window.userSettings, uid: '42' };
    localStorage.setItem('wpe-list-settings:required-column-fixture', JSON.stringify({
      size: 10, columns: { target: false, description: false }, filters: { "column:0": true }
    }));
    const host = document.createElement('section');
    host.className = 'wpe-ui';
    host.innerHTML = '<button id="required-settings">Settings</button><aside id="required-panel" hidden></aside><table id="required-column-fixture"><thead><tr><th>Target</th><th>Description</th></tr></thead><tbody><tr><td data-wpe-column="target">Posts</td><td data-wpe-column="description">Optional</td></tr></tbody></table>';
    document.querySelector('[data-wpessential-surface="core"]').append(host);
    window.wpessentialUi.enhanceTable(host.querySelector('table'), {
      rowSelector: 'tbody > tr', itemsLabel: 'Fixtures', perPage: 7,
      filters: [{ key: 'target', column: 0, label: 'Target filter', visible: false }],
      columns: [
        { key: 'target', label: 'Target', visible: true, required: true },
        { key: 'description', label: 'Description', visible: true }
      ],
      settingsButton: host.querySelector('button'),
      settingsPanel: host.querySelector('aside')
    });
  });
  await expect(page.locator('#required-column-fixture [data-wpe-column="target"]')).toBeVisible();
  await expect(page.locator('#required-column-fixture [data-wpe-column="description"]')).toBeHidden();
  await page.locator('#required-settings').click();
  await expect(page.locator('#required-panel').getByRole('checkbox', { name: 'Target', exact: true })).toHaveCount(0);
  const optional = page.locator('#required-panel').getByRole('checkbox', { name: 'Description', exact: true });
  await expect(optional).not.toBeChecked();
  await optional.check();
  await expect(page.locator('#required-column-fixture [data-wpe-column="description"]')).toBeVisible();
  const key = await page.evaluate(() => {
    const directory = location.pathname.slice(0, location.pathname.lastIndexOf('/') + 1);
    return 'wpe-list-settings-v2:' + encodeURIComponent(directory) + ':42:required-column-fixture';
  });
  expect(await page.evaluate(() => localStorage.getItem('wpe-list-settings:required-column-fixture'))).toBeNull();
  const saved = await page.evaluate(name => JSON.parse(localStorage.getItem(name)), key);
  expect(saved.columns.target).toBe(true);
  expect(saved.columns.description).toBe(true);
  expect(saved.filters).toEqual({ 'field:target': true });
  await optional.uncheck();
  const drawer = page.locator('#required-panel');
  await expect(drawer.getByRole('checkbox', { name: 'Target filter' })).toBeChecked();
  await drawer.getByRole('button', { name: 'Reset to Default' }).click();
  await expect(optional).toBeChecked();
  await expect(drawer.getByRole('checkbox', { name: 'Target filter' })).not.toBeChecked();
  await expect(drawer.getByLabel('Custom items per page')).toHaveValue('7');
  expect(await page.evaluate(name => localStorage.getItem(name), key)).toBeNull();
  await expect(page.locator('#required-column-fixture [data-wpe-column="description"]')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('wpe-list-settings:required-column-fixture'))).toBeNull();
});

test('listing schema validates JSON data and rejects unsupported configuration', async ({ page }) => {
  await visitCore(page, 'wpessential');
  const results = await page.evaluate(() => {
    const valid = { schemaVersion: 1, id: 'fixture', type: 'listing', itemsLabel: 'Items', perPage: 20, columns: [{key: 'name', label: 'Name', visible: true}] };
    const parse = window.wpessentialUi.parseListingSchema;
    const parsed = parse(JSON.parse(JSON.stringify(valid)));
    const detached = parsed !== valid && parsed.columns !== valid.columns;
    const invalid = [
      {...valid, columns: [{...valid.columns[0], type: () => true}]},
      {...valid, columns: [{...valid.columns[0], copyLabel: 123}]},
      {...valid, schemaVersion: 2}, {...valid, perPage: 0}, {...valid, perPage: 101},
      {...valid, columns: []}, {...valid, columns: [...valid.columns, ...valid.columns]},
      {...valid, columns: [{key: 'constructor', label: 'Unsafe', visible: true}]},
      {...valid, columns: [{key: 'name', label: '', visible: true}]},
      {...valid, action: () => true}, {...valid, columns: [{...valid.columns[0], required: 'yes'}]}
    ];
    return {detached, valid: parsed, rejected: invalid.map(value => {try {parse(value); return false;} catch {return true;}})};
  });
  expect(results.detached).toBe(true);
  expect(results.valid.id).toBe('fixture');
  expect(results.rejected.every(Boolean)).toBe(true);
});

test('shared cell registry renders untrusted values as text and guards extension IDs', async ({ page }) => {
  await visitCore(page, 'wpessential');
  const result = await page.evaluate(() => {
    const ui = window.wpessentialUi;
    const unsafe = '<img src=x onerror=alert(1)>';
    const text = ui.renderTableCell({key: 'name', type: 'text'}, unsafe);
    const fallback = ui.renderTableCell({key: 'name', type: 'unknown'}, unsafe);
    const empty = ui.renderTableCell({key: 'name', type: 'copyable'}, '');
    let duplicate = false;
    try { ui.registerCellRenderer('text', () => document.createElement('td')); } catch { duplicate = true; }
    ui.registerCellRenderer('fixture-cell', (config, value) => {
      const td = document.createElement('td');
      td.textContent = 'Extension: ' + value;
      return td;
    });
    return {
      text: text.textContent, fallback: fallback.textContent,
      images: text.querySelectorAll('img').length + fallback.querySelectorAll('img').length,
      empty: empty.textContent, emptyButtons: empty.querySelectorAll('button').length,
      duplicate, extension: ui.renderTableCell({key:'name',type:'fixture-cell'},'ok').textContent
    };
  });
  expect(result).toEqual({
    text: '<img src=x onerror=alert(1)>', fallback: '<img src=x onerror=alert(1)>',
    images: 0, empty: '—', emptyButtons: 0, duplicate: true, extension: 'Extension: ok'
  });
});

test('shared copyable cell reports clipboard success and failure', async ({ page }) => {
  await visitCore(page, 'wpessential');
  for (const fails of [false, true]) {
    await page.evaluate((fails) => {
      Object.defineProperty(navigator, 'clipboard', {configurable:true, value:{
        writeText: async (value) => {
          if (fails) throw new Error('Clipboard unavailable');
          window.fixtureCopied = value;
        }
      }});
      if (fails) document.execCommand = () => false;
      document.querySelector('#copy-fixture')?.remove();
      const cell = window.wpessentialUi.renderTableCell({key:'shortcode_key',type:'copyable',copyLabel:'shortcode key'}, 'wpecc_fixture');
      const table = document.createElement('table');
      table.id = 'copy-fixture';
      table.createTBody().insertRow().append(cell);
      document.querySelector('[data-wpessential-surface="core"]').append(table);
    }, fails);
    const button = page.locator('#copy-fixture button');
    await button.click();
    await expect(button).toHaveText(fails ? 'Ctrl/Cmd+C' : 'Copied');
    await expect(button).toHaveAttribute('aria-label', fails ? 'Press Ctrl or Cmd+C to copy shortcode key' : 'Copied shortcode key wpecc_fixture');
    if (!fails) expect(await page.evaluate(() => window.fixtureCopied)).toBe('wpecc_fixture');
    else {
      const input = page.locator('#copy-fixture input');
      await expect(input).toBeFocused();
      expect(await input.evaluate(node => node.value.slice(node.selectionStart, node.selectionEnd))).toBe('wpecc_fixture');
    }
  }
});

test('listing schemas preserve registered renderer IDs and copy labels', async ({page}) => {
  await visitCore(page, 'wpessential');
  const column = await page.evaluate(() => window.wpessentialUi.parseListingSchema({
    schemaVersion:1,id:'fixture',type:'listing',itemsLabel:'Items',perPage:20,
    columns:[{key:'shortcode',label:'Shortcode',visible:true,type:'copyable',copyLabel:'shortcode key'}]
  }).columns[0]);
  expect(column.type).toBe('copyable');
  expect(column.copyLabel).toBe('shortcode key');
});

test('shared select and numeric bounds apply together only after validation', async ({ page }) => {
  await visitCore(page, 'wpessential');
  await page.evaluate(() => {
    const host = document.createElement('section');
    host.className = 'wpe-ui';
    host.id = 'bounds-fixture';
    host.innerHTML = '<table id="bounds-table"><thead><tr><th>Type</th><th>Count</th></tr></thead><tbody><tr><td>A</td><td>0</td></tr><tr><td>B</td><td>5</td></tr><tr><td>A</td><td>—</td></tr></tbody></table>';
    document.querySelector('[data-wpessential-surface="core"]').append(host);
    const options = window.wpessentialUi.listingOptions({
      schemaVersion: 1, id: 'bounds', type: 'listing', itemsLabel: 'Items', perPage: 10,
      columns: [{ key: 'type', label: 'Type', visible: true }, { key: 'count', label: 'Count', visible: true }],
      filters: [
        { key: 'type', type: 'select', label: 'Type', visible: true, values: [{ value: 'A', label: 'Alpha' }, { value: 'B', label: 'Beta' }] },
        { key: 'count', type: 'numberRange', label: 'Count', visible: true, min: 0, max: 10 }
      ]
    });
    window.wpessentialUi.enhanceTable(host.querySelector('table'), { ...options, rowSelector: 'tbody > tr' });
  });
  const host = page.locator('#bounds-fixture');
  const rows = host.locator('tbody tr:visible');
  const min = host.getByLabel('Count minimum');
  const max = host.getByLabel('Count maximum');
  const apply = host.getByRole('button', { name: 'Filter', exact: true });
  await max.fill('0');
  await apply.click();
  await expect(rows).toHaveCount(1);
  await expect(rows).toHaveText('A0');
  await host.locator('select[aria-label="Filter by type"]').selectOption({ label: 'Beta' }, { force: true });
  await min.fill('5');
  await apply.click();
  await expect(min).toHaveAttribute('aria-invalid', 'true');
  await expect(rows).toHaveText('A0');
  await max.fill('5');
  await apply.click();
  await expect(rows).toHaveText('B5');
});

test('bulk controls share partial selection, eligibility and pending state', async ({ page }) => {
  await visitCore(page, 'wpessential');
  await page.evaluate(() => {
    const host = document.createElement('section');
    host.className = 'wpe-ui';
    host.id = 'bulk-fixture';
    host.innerHTML = '<table id="bulk-example"><thead><tr><th>Name</th></tr></thead><tbody><tr data-id="one"><td>One</td></tr><tr data-id="two"><td>Two</td></tr><tr data-id="builtin"><td>Built-in</td></tr></tbody></table>';
    document.querySelector('[data-wpessential-surface="core"]').append(host);
    window.bulkCalls = [];
    window.wpessentialUi.enhanceTable(host.querySelector('table'), {
      rowSelector: 'tr[data-id]', itemsLabel: 'Records',
      bulk: {
        actions: () => [['publish', 'Publish']],
        eligible: row => row.dataset.id !== 'builtin',
        canApply: (action, row) => action === 'publish' && row.dataset.id === 'one',
        idOf: row => row.dataset.id,
        run: (action, ids) => {
          window.bulkCalls.push([action, ids]);
          return new Promise((resolve, reject) => {
            window.finishBulk = success => success ? resolve() : reject(new Error('Failed'));
          });
        }
      }
    });
  });
  const host = page.locator('#bulk-fixture');
  const all = host.locator('thead input, tfoot input');
  const inputs = host.locator('tbody tr[data-id] input');
  const apply = host.getByRole('button', { name: 'Apply', exact: true });
  await expect(all).toHaveCount(2);
  await expect(inputs.last()).toBeDisabled();
  await inputs.first().check();
  for (const box of [all.first(), all.last()]) await expect(box).toHaveJSProperty('indeterminate', true);
  await inputs.nth(1).check();
  await expect(all.last()).toBeChecked();
  await host.locator('#bulk-example-bulk-bottom').selectOption('publish', { force: true });
  await expect(host.locator('#bulk-example-bulk')).toHaveValue('publish');
  await apply.last().click();
  await expect(apply.first()).toBeDisabled();
  await expect(all.last()).toBeDisabled();
  await apply.first().dispatchEvent('click');
  expect(await page.evaluate(() => window.bulkCalls)).toEqual([['publish', ['one']]]);
  await page.evaluate(() => window.finishBulk(false));
  await expect(host.locator('.wpe-ui-tablenav__bulk-feedback')).toContainText('Bulk action failed');
  await expect(apply.last()).toBeEnabled();
  await apply.first().click();
  await page.evaluate(() => window.finishBulk(true));
  await expect(apply.first()).toBeEnabled();
  await expect(host.locator('.wpe-ui-tablenav__bulk-feedback')).toBeEmpty();
  await expect(inputs.last()).toBeDisabled();
});

test('shared editor conditions follow nested groups, multi-select, text and form reset', async ({ page }) => {
  await visitCore(page, 'wpessential');
  await page.evaluate(() => {
    const form = document.createElement('form');
    form.id = 'conditional-editor';
    form.innerHTML = '<input id="allow" type="checkbox" checked><select multiple id="targets"><option selected>a</option><option>b</option></select><textarea id="note"></textarea><section><div class="wpe-ui-field"><input id="dependent" value="Saved"></div></section>';
    document.querySelector('[data-wpessential-surface="core"]').append(form);
    form.querySelector('section').dataset.wpeVisibility = JSON.stringify({ field: 'allow', values: [true] });
    form.querySelector('#dependent').dataset.wpeVisibility = JSON.stringify({
      all: [{ field: 'targets', values: ['a'] }, { any: [
        { field: 'targets', values: ['b'] }, { field: 'note', values: ['show'] }
      ] }]
    });
    window.wpessentialUi.bindSchemaVisibility(form);
    window.wpessentialUi.bindSchemaVisibility(form);
  });
  const form = page.locator('#conditional-editor');
  const field = form.locator('#dependent');
  await expect(field).toBeHidden();
  await form.locator('#targets').selectOption(['a', 'b']);
  await expect(field).toBeVisible();
  await form.locator('#allow').uncheck();
  await expect(field).toBeHidden();
  await form.locator('#allow').check();
  await form.locator('#targets').selectOption(['a']);
  await expect(field).toBeHidden();
  await form.locator('#note').fill('show');
  await expect(field).toBeVisible();
  await form.evaluate(node => node.reset());
  await expect(field).toBeHidden();
  await expect(field).toHaveValue('Saved');
});

test('shared requirements follow schema visibility and restore on reset', async ({ page }) => {
  await visitCore(page, 'wpessential');
  await page.evaluate(() => {
    const form = document.createElement('form');
    form.id = 'requirements-fixture';
    form.innerHTML = '<input type="checkbox" id="section-on" checked><input type="checkbox" id="must"><section><label for="detail">Detail</label><textarea id="detail"></textarea><label for="fixed">Fixed</label><input id="fixed" required></section>';
    document.querySelector('[data-wpessential-surface="core"]').append(form);
    form.querySelector('section').dataset.wpeVisibility = JSON.stringify({ field: 'section-on', values: [true] });
    form.querySelector('#detail').dataset.wpeRequiredWhen = JSON.stringify({ all: [{ field: 'must', values: [true] }] });
    window.wpessentialUi.bindSchemaVisibility(form);
  });
  const form = page.locator('#requirements-fixture');
  const marks = form.locator('.wpe-ui-required-mark');
  await expect(marks).toHaveCount(1);
  await form.locator('#must').check();
  await expect(marks).toHaveCount(2);
  await expect(form.locator('#detail')).toHaveJSProperty('required', true);
  await form.locator('#fixed').fill('kept');
  expect(await form.evaluate(node => node.checkValidity())).toBe(false);
  await form.locator('#section-on').uncheck();
  await expect(marks).toHaveCount(0);
  expect(await form.evaluate(node => node.checkValidity())).toBe(true);
  await form.locator('#section-on').check();
  await expect(form.locator('#fixed')).toHaveValue('kept');
  await expect(marks).toHaveCount(2);
  await form.evaluate(node => node.reset());
  await expect(marks).toHaveCount(1);
  await expect(form.locator('#fixed')).toHaveJSProperty('required', true);
  await expect(form.locator('#detail')).toHaveJSProperty('required', false);
});

test('editor availability combines rules and preserves disabled fields on reset', async ({ page }) => {
  await visitCore(page, 'wpessential');
  await page.evaluate(() => {
    const form = document.createElement('form');
    form.id = 'availability-fixture';
    form.innerHTML = '<input type="checkbox" id="can-edit"><input type="checkbox" id="blocked"><textarea id="editable" name="detail" required></textarea><select id="protected-field" disabled><option>Fixed</option></select>';
    document.querySelector('[data-wpessential-surface="core"]').append(form);
    for (const control of form.querySelectorAll('textarea, select')) {
      control.dataset.wpeEnabledWhen = JSON.stringify({ all: [{ field: 'can-edit', values: [true] }] });
      control.dataset.wpeDisabledWhen = JSON.stringify({ field: 'blocked', values: [true] });
    }
    window.wpessentialUi.bindSchemaVisibility(form);
  });
  const form = page.locator('#availability-fixture');
  const field = form.locator('#editable');
  await expect(field).toBeDisabled();
  expect(await form.evaluate(node => node.checkValidity())).toBe(true);
  await form.locator('#can-edit').check();
  await expect(field).toBeEnabled();
  await expect(form.locator('#protected-field')).toBeDisabled();
  expect(await form.evaluate(node => node.checkValidity())).toBe(false);
  await field.fill('kept');
  await form.locator('#blocked').check();
  await expect(field).toBeDisabled();
  expect(await form.evaluate(node => new FormData(node).has('detail'))).toBe(false);
  await form.locator('#blocked').uncheck();
  await expect(field).toHaveValue('kept');
  expect(await form.evaluate(node => new FormData(node).get('detail'))).toBe('kept');
  await form.evaluate(node => node.reset());
  await expect(field).toBeDisabled();
  await expect(form.locator('#protected-field')).toBeDisabled();
});

test('shared row and bulk policies agree and reject stale or repeated operations', async ({ page }) => {
  await visitCore(page, 'wpessential');
  const result = await page.evaluate(async () => {
    const ui = window.wpessentialUi;
    const record = { id: 'books', status: 'draft', revision: 1, payload: {} };
    const labels = ui.rowActions(record).textContent;
    const limited = ui.rowActions(record, ['edit', 'trash']).textContent;
    const mismatches = [];
    for (const status of ['published', 'draft', 'disabled']) {
      for (const locked of [true, false]) {
        for (const trashed of [true, false]) {
          const item = { ...record, status, payload: { locked, trashed } };
          const row = document.createElement('tr');
          ui.markRow(row, item);
          for (const action of ['disable', 'publish', 'lock', 'unlock', 'trash', 'delete', 'restore', 'duplicate']) {
            if (ui.canRunLifecycle(action, item) !== ui.lifecycleActionApplies(action, row)) mismatches.push(action);
          }
        }
      }
    }
    const sent = [];
    const ctx = { noun: { one: 'item', many: 'items' }, send: async (action, item) => { sent.push([action, item.id]); } };
    const changed = await ui.runLifecycle('publish', [record, { ...record }], ctx);
    const trashed = { ...record, status: 'published', payload: { trashed: true, locked: true } };
    const blocked = await ui.runLifecycle('disable', [trashed], ctx);
    const disabled = ui.rowActions(trashed).querySelector('[data-wpe-row-action="delete"]').disabled;
    const unknown = ['edit', 'constructor', '__proto__', 'missing'].some(id => ui.canRunLifecycle(id, record));
    return { labels, limited, mismatches, sent, changed, blocked, disabled, unknown };
  });
  expect(result).toEqual({
    labels: 'Edit | Duplicate | Publish | Lock | Trash', limited: 'Edit | Trash',
    mismatches: [], sent: [['publish', 'books']], changed: 1, blocked: 0, disabled: true, unknown: false
  });
});

test('shared draft import rejects stale previews and invalidates formatted input', async ({ page }) => {
  await visitCore(page, 'wpessential');
  await page.evaluate(() => {
    const trigger = document.createElement('button');
    document.querySelector('[data-wpessential-surface="core"]').append(trigger);
    window.wpessentialUi.bindJsonDraftImport(trigger, {
      id: 'fixture-import', title: 'Import fixture', description: 'Review the draft',
      sourceLabel: 'Fixture JSON', validMessage: 'Valid', readyMessage: 'Ready', formattedMessage: 'Formatted'
    }, () => new Promise(resolve => { window.completePreview = resolve; }), () => {});
    trigger.click();
  });
  const dialog = page.getByRole('dialog', { name: 'Import fixture' });
  const source = dialog.getByLabel('Fixture JSON');
  const preview = dialog.getByRole('button', { name: 'Preview import' });
  const create = dialog.getByRole('button', { name: 'Create draft' });
  await source.fill('{');
  await expect(preview).toBeDisabled();
  await source.fill('{"a":1}');
  await preview.click();
  await source.evaluate(node => {
    for (const value of ['{}', '{"a":1}']) {
      node.value = value;
      node.dispatchEvent(new Event('input'));
    }
    window.completePreview({ valid: true, source_hash: 'old' });
  });
  await expect(preview).toBeEnabled();
  await expect(create).toBeDisabled();
  await preview.click();
  await page.evaluate(() => window.completePreview({ valid: true, source_hash: 'fresh' }));
  await expect(create).toBeEnabled();
  await dialog.getByRole('button', { name: 'Format JSON' }).click();
  await expect(create).toBeDisabled();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toHaveCount(0);
});

test('shared JSON export preserves source, rejects unsafe filenames and releases its download', async ({ page }) => {
  await visitCore(page, 'wpessential');
  const source = '{"name":"<b>Books</b>","id":9007199254740993}';
  const rejected = await page.evaluate(text => {
    const button = document.createElement('button');
    button.id = 'export-fixture';
    button.textContent = 'Export fixture';
    document.querySelector('[data-wpessential-surface="core"]').append(button);
    const config = { id: 'books-export', title: 'Books export', description: 'Saved records', filename: 'books.json' };
    const revoke = URL.revokeObjectURL.bind(URL);
    URL.revokeObjectURL = url => {
      window.exportRevoked = url;
      revoke(url);
    };
    const show = window.wpessentialUi.showJsonExport;
    let errors = 0;
    for (const [filename, data] of [['../file.json', text], ['file.php', text], ['books.json', '{']]) {
      try { show(button, { ...config, filename }, data); } catch { errors++; }
    }
    button.addEventListener('click', () => show(button, config, text));
    button.click();
    return errors;
  }, source);
  expect(rejected).toBe(3);
  const dialog = page.getByRole('dialog', { name: 'Books export' });
  await expect(dialog.locator('pre')).toHaveText(source);
  await expect(dialog.locator('b')).toHaveCount(0);
  const link = dialog.getByRole('link', { name: 'Download JSON' });
  const url = await link.getAttribute('href');
  expect(await page.evaluate(async href => (await fetch(href)).text(), url)).toBe(source);
  const download = page.waitForEvent('download');
  await link.click();
  expect((await download).suggestedFilename()).toBe('books.json');
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('#export-fixture')).toBeFocused();
  expect(await page.evaluate(() => window.exportRevoked)).toBe(url);
});

test('public builder v1 protects drafts and rejects stale asynchronous validation', async ({ page }) => {
  await visitCore(page, 'wpessential');
  const result = await page.evaluate(async () => {
    const api = window.wpessentialUi.builderV1;
    const host = document.createElement('section');
    const form = document.createElement('form');
    const field = document.createElement('input');
    form.append(field);
    host.append(form);
    document.body.append(host);
    const session = api.editorSession(host, () => field.value);
    const swap = () => document.dispatchEvent(new Event('wpe:before-screen-replace', {cancelable:true}));
    session.capture();
    const clean = swap();
    field.value = 'one';
    const dirty = !swap();
    const messages = [];
    const writes = [];
    let release;
    const validation = new Promise(resolve => { release = resolve; });
    const run = api.editorRunner(host, message => messages.push(message));
    api.bindEditorWorkflow(form, {
      run, prepare: () => field.value, validate: () => validation,
      save: async value => { writes.push(value); },
    });
    form.requestSubmit();
    form.requestSubmit();
    const busy = host.getAttribute('aria-busy');
    field.value = 'two';
    field.dispatchEvent(new Event('input', {bubbles:true}));
    release(true);
    await new Promise(resolve => setTimeout(resolve, 0));
    const stale = writes.length === 0 && messages.some(text => text.includes('changed during validation'));
    form.requestSubmit();
    await new Promise(resolve => setTimeout(resolve, 0));
    const denied = !await session.allowDiscard(async () => { field.value = 'three'; return true; });
    session.close();
    host.remove();
    return {version:api.version, clean, dirty, busy, stale, writes, denied, released:swap()};
  });
  expect(result).toEqual({version:1,clean:true,dirty:true,busy:'true',stale:true,writes:['two'],denied:true,released:true});
});

test('add-ons mount a schema listing in the UI bundle without the CPT entry', async ({ page }) => {
  await visitCore(page, 'wpessential');
  await page.evaluate(() => {
    const api = window.wpessentialUi.builderV1;
    const host = document.createElement('section');
    host.className = 'wpe-ui';
    host.innerHTML = '<div data-wpe-configured-builder><p data-wpe-feedback></p><div data-wpe-list><table id="wpessential-partner-table"><thead><tr><th>Name</th></tr></thead><tbody></tbody></table></div><div data-wpe-editor hidden><form><input data-wpessential-partner-field="name"><button type="button" data-wpe-return>Close</button></form></div></div>';
    document.body.append(host);
    host.firstElementChild.dataset.wpeConfiguredBuilder = JSON.stringify({
      listing: {schemaVersion:1, id:'partner', type:'listing', itemsLabel:'Views', perPage:20, columns:[{key:'name',label:'Name',visible:true,required:true}]},
      basics:'Partner', permissions:{create:false,edit:false}, records:[{id:'a',revision:1,payload:{name:'Partner view'}}],
      route:{ajaxUrl:location.href,ajaxAction:'fixture',type:'save',nonce:'fixture'},
    });
    api.mount(host);
    api.mount(host);
  });
  const rows = page.locator('#wpessential-partner-table [data-wpe-configured-row]');
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('Partner view');
  await expect(rows.getByRole('button', {name:'Edit'})).toHaveCount(0);
});

test('shared editor panels preserve controls, compare, restore and review copies on mobile', async ({ page }) => {
  await visitCore(page, 'wpessential');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    const form = document.createElement('form');
    form.id = 'book-form';
    const input = document.createElement('input');
    input.value = 'New title';
    input.setAttribute('aria-label', 'Book title');
    const save = document.createElement('button');
    save.type = 'button';
    save.textContent = 'Save book';
    form.append(input, save);
    document.querySelector('[data-wpessential-surface="core"]').prepend(form);
    const options = {
      prefix: 'book', title: 'Book', controls: [save],
      read: () => ({title: input.value}), snapshot: () => input.value,
      current: () => ({id: 'book', revision: 2}),
      history: async () => ({id: 'book', revision: 2, items: [
        {revision: 1, author: 'Editor', savedAt: '2026-10-11', payload: {title: 'Old title'}}
      ]}),
      restore: data => { input.value = data.title; },
      transfer: {
        copy: data => ({title: data.title + ' copy'}),
        preview: async data => data,
        create: async () => ({definition: {id: 'new', status: 'draft'}}),
        created: id => { form.dataset.created = id; }
      }
    };
    window.wpessentialUi.builderV1.mountEditor(form, options);
    window.wpessentialUi.builderV1.mountEditor(form, options);
  });
  const form = page.locator('#book-form');
  await expect(form.locator('[data-wpe-builder-card="publishing"] button').filter({hasText: 'Save book'})).toHaveCount(1);
  const history = form.getByRole('button', {name: 'Revision history'});
  await history.press('Enter');
  await form.getByText(/Revision 1 ·.*Editor/).click();
  await expect(form.locator('details pre')).toContainText('New title');
  await form.getByRole('button', {name: 'Restore to draft'}).click();
  await page.getByRole('dialog').getByRole('button', {name: 'Restore to draft'}).click();
  await expect(form.getByLabel('Book title')).toHaveValue('Old title');
  await expect(history).toBeFocused();
  await form.getByRole('button', {name: 'Duplicate as draft'}).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('textarea')).toHaveValue(/Old title copy/);
  await dialog.getByRole('button', {name: 'Preview import'}).click();
  const create = dialog.getByRole('button', {name: 'Create draft'});
  await expect(create).toBeEnabled();
  page.once('dialog', alert => alert.accept());
  await create.click();
  await expect(form).toHaveAttribute('data-created', 'new');
  await form.getByRole('button', {name: 'Export JSON'}).click();
  await expect(page.getByRole('link', {name: 'Download JSON'})).toHaveAttribute('download', 'book.json');
  await page.keyboard.press('Escape');
  await expect(form.getByLabel('Book title')).toHaveValue('Old title');
});
