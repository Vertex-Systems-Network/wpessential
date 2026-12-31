import fs from 'node:fs/promises';
import { compareBuilderStates, compareHistoricalBuilder } from './support/builder-visual.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import process from 'node:process';

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { runCLI } from '@wp-playground/cli';
import { signedInAccountStep } from './support/account-state.mjs';
import { clickRowAction } from './support/row-actions.mjs';

const pluginDirectory = process.env.WPE_E2E_PLUGIN_DIR;
const supportSchemaFixture = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../fixtures/cpt-support-arguments');

if (!pluginDirectory) {
  throw new Error('WPE_E2E_PLUGIN_DIR must point to the unpacked WPEssential distributable.');
}

let playground;

// The editor (Add/Edit) and the list are separate pages.
async function visitCpts(page, slug = 'wpessential-cpt') {
  const response = await page.goto(
    `${playground.serverUrl}/wp-admin/admin.php?page=${slug}`,
    { waitUntil: 'domcontentloaded' },
  );

  expect(response, 'CPT Builder navigation should return a response.').not.toBeNull();
  expect(response?.ok(), 'CPT Builder should return a successful HTTP response.').toBe(true);

  const root = page.locator('#wpessential-admin-root');
  await expect(root).toBeVisible();
  return root;
}

// Check the live shared workspace cascade, including the standard editor parent rules.
async function expectThreeSupportColumns(page) {
  const fieldset = page.locator('fieldset.wpessential-cpt-options--supports');
  const grid = fieldset.locator(':scope > .wpe-ui-field-grid');
  await expect(grid).toBeVisible();
  const layout = await grid.evaluate((element) => {
    const cells = Array.from(element.children).filter((child) => !child.hidden).slice(0, 3);
    const boxes = cells.map((cell) => cell.getBoundingClientRect());
    return {
      columns: getComputedStyle(element).gridTemplateColumns.split(' ').length,
      sameRow: boxes.length === 3 && boxes.every((box) => Math.abs(box.y - boxes[0].y) < 2),
      distinctColumns: boxes.length === 3 && boxes[0].x < boxes[1].x && boxes[1].x < boxes[2].x,
      fullWidth: Math.abs(element.getBoundingClientRect().width - (element.parentElement.clientWidth - parseFloat(getComputedStyle(element.parentElement).paddingLeft) - parseFloat(getComputedStyle(element.parentElement).paddingRight))) < 2,
    };
  });
  expect(layout).toEqual({ columns: 3, sameRow: true, distinctColumns: true, fullWidth: true });
}

// Compare the actual panel to its layout, not to the viewport (WP admin has its own sidebar).
async function expectFullBuilderWidth(root, panelClass) {
  const layout = root.locator('.wpe-ui-builder__layout');
  const panel = layout.locator(panelClass).first();
  await expect(panel).toBeVisible();
  await expect.poll(async () => {
    const outer = await layout.boundingBox();
    const inner = await panel.boundingBox();
    if (!outer || !inner || outer.width === 0) return false;
    return Math.abs(inner.x - outer.x) <= 2 &&
      Math.abs(inner.width - outer.width) <= 2;
  }).toBe(true);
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
      {
        hostPath: supportSchemaFixture,
        vfsPath: '/wordpress/wp-content/mu-plugins',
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

test('packaged CPT Builder renders the bounded editor and progressively enhances', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => {
    pageErrors.push(error.message);
  });

  await page.setViewportSize({ width: 1920, height: 1080 });
  const root = await visitCpts(page);
  await expectFullBuilderWidth(root, '.wpe-ui-builder__editor');
  await page.setViewportSize({ width: 760, height: 900 });
  await expectFullBuilderWidth(root, '.wpe-ui-builder__editor');
  await page.setViewportSize({ width: 1920, height: 1080 });
  await expectFullBuilderWidth(root, '.wpe-ui-builder__editor');

  await expect(page.getByRole('heading', { name: 'Custom Post Types', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Add custom post type', level: 2 })).toBeVisible();
  await expect(page.locator('#wpessential-cpt-form .wpe-ui-panel__head')).toHaveCount(1);
  await expect(page.locator('#wpessential-cpt-form .wpessential-cpt-grid.wpe-ui-field-grid')).toHaveCount(1);
  await expect(page.locator('#wpessential-cpt-form .wpessential-cpt-behavior-row')).toHaveCount(4);
  await expect(page.getByLabel('Post type key')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Plural name', exact: true })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Singular name', exact: true })).toBeVisible();
  await expect(page.locator('.wpessential-cpt-options--behavior')).toHaveCount(1);
  await expect(page.locator('.wpessential-cpt-options--supports')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Validate' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Activate Custom Post Type', exact: true })).toBeVisible();
  await expect(page.locator('#wpessential-cpt-status')).toHaveValue('published');
  await expect(page.getByRole('link', { name: /All post types/ })).toBeVisible();
  await expect(root).toHaveAttribute('data-wpessential-surface', 'custom-post-types');
  await expect(root).toHaveAttribute('data-wpessential-enhanced', 'ready');
  const wizardToggle = page.getByRole('switch', { name: 'Wizard mode' });
  if (await wizardToggle.isChecked()) await wizardToggle.uncheck();
  await page.getByLabel('Post type key').fill('book');
  await page.getByRole('radio', { name: 'Advanced', exact: true }).click();
  await page.locator('details').filter({ has: page.locator('summary').getByText('Visibility', { exact: true }) }).locator('> summary').click();
  await page.getByLabel('Has archive').check();
  await page.locator('details').filter({ has: page.locator('summary').getByText('Permalink', { exact: true }) }).locator('> summary').click();
  const urlPreview = page.locator('[data-wpessential-cpt-url-preview]');
  await expect(urlPreview).toContainText('Archive: /book/');
  await expect(urlPreview).toContainText('Single: /book/example/');
  await page.getByLabel('Pretty permalinks').selectOption('custom');
  await page.getByLabel('Permalink slug').fill('library/books');
  await expect(urlPreview).toContainText('Single: /library/books/example/');

  // The list is its own page, with a way to add a new post type.
  const listRoot = await visitCpts(page, 'wpessential-post-types');
  await expectFullBuilderWidth(listRoot, '.wpe-ui-builder__list');
  await expect(page.locator('#wpessential-cpt-table')).toBeVisible();
  await expect(page.locator('#wpessential-cpt-table tbody tr[data-wpessential-cpt-row]:not([data-wpe-existing])')).toHaveCount(0);
  await expect(page.getByLabel('Post type key')).toHaveCount(0);
  await expect(listRoot).toHaveAttribute('data-wpessential-enhanced', 'ready');
  await page.getByRole('link', { name: 'Add New', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Add custom post type', level: 2 })).toBeVisible();
  expect(pageErrors, `Unexpected CPT Builder browser errors: ${pageErrors.join(' | ')}`).toEqual([]);
});

test('bounded CPT editor preserves hidden runtime options and supports in its save contract', async ({ page }) => {
  const seeded = {
    id: '11111111-1111-4111-8111-111111111111',
    status: 'draft',
    revision: 1,
    payload: {
      post_type_key: 'rc_book',
      name: 'RC Books',
      singular_name: 'RC Book',
      description: 'Seeded with advanced runtime options.',
      public: true,
      show_in_rest: true,
      hierarchical: false,
      supports: ['title', 'editor', 'author'],
      capability_assignments: { publish_posts: { roles: ['editor'], users: [12, 34] } },
      custom_supports: ['reading-time'],
      custom_support_descriptions: { 'reading-time': 'Shows estimated reading time.' },
      support_arguments: {
        editor: {
          provider_id: 'tests.editor-options',
          values: { format_mode: 'plain', max_words: 240, media_buttons: false },
        },
      },
      has_archive: 'rc-books',
      rewrite: { slug: 'rc/library', with_front: false },
      query_var: 'rc_book',
      can_export: false,
      delete_with_user: true,
      menu_icon: 'dashicons-book-alt',
    },
  };
  let currentDefinition = seeded;
  let capturedSavePayload = null;

  await visitCpts(page, 'wpessential-post-types');
  await page.route('**/wp-admin/admin-ajax.php', async (route) => {
    const request = route.request();
    if (request.method() !== 'POST') {
      await route.continue();
      return;
    }

    const body = new URLSearchParams(request.postData() ?? '');
    const type = body.get('type');
    if (type === 'cpt.list') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { definitions: [currentDefinition] } }),
      });
      return;
    }

    if (type === 'cpt.validate') {
      const payload = JSON.parse(body.get('payload_json') ?? '{}');
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            valid: true,
            issues: [],
            candidate: {
              post_type_key: payload?.payload?.post_type_key ?? null,
            },
          },
        }),
      });
      return;
    }

    if (type === 'cpt.save') {
      capturedSavePayload = JSON.parse(body.get('payload_json') ?? '{}');
      currentDefinition = {
        ...seeded,
        status: capturedSavePayload.status,
        revision: 2,
        payload: capturedSavePayload.payload,
      };
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { definition: currentDefinition } }),
      });
      return;
    }

    await route.continue();
  });

  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect(page.getByText('Custom post types refreshed.')).toBeVisible();

  const row = page.locator(`tr[data-wpessential-cpt-row="${seeded.id}"]`);
  await expect(row).toBeVisible();
  await expect(row).toContainText('RC Books');
  await expect(row).toContainText('rc_book');
  // Edit opens the separate editor page for this definition.
	await clickRowAction(row, 'Edit');
  await page.waitForURL(/page=wpessential-cpt&definition=/);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await expectFullBuilderWidth(page.locator('#wpessential-admin-root'), '.wpe-ui-builder__editor');

  await expect(page.getByLabel('Post type key')).toHaveValue('rc_book');
  await expect(page.getByRole('textbox', { name: 'Plural name', exact: true })).toHaveValue('RC Books');
  await page.locator('summary').filter({ has: page.getByText('Supports', { exact: true }) }).click();
  await expect(page.getByLabel('Reading Time', { exact: true })).toHaveAccessibleDescription('Shows estimated reading time.');
  await expect(page.getByRole('checkbox', { name: 'Title', exact: true })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Editor', exact: true })).toBeChecked();
  await expect(page.getByRole('group', { name: 'Test editor options' })).toBeVisible();
  await expect(page.getByLabel('Configure editor arguments')).toBeChecked();
  await expect(page.locator('[data-wpe-cpt-support-schema-value="tests.editor-options:format_mode"]')).toHaveValue('plain');
  await expect(page.locator('[data-wpe-cpt-support-schema-value="tests.editor-options:max_words"]')).toHaveValue('240');
  await expect(page.locator('[data-wpe-cpt-support-schema-value="tests.editor-options:media_buttons"]')).toHaveValue('false');

  await page.getByRole('textbox', { name: 'Plural name', exact: true }).fill('RC Books Updated');
  await page.getByRole('radio', { name: 'Advanced', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Trackbacks', exact: true }).check();
  await page.getByRole('radio', { name: 'Expert', exact: true }).click();
  await page.locator('summary').filter({ has: page.getByText('Capability map', { exact: true }) }).click();
  const publishMapping = page.getByLabel('Publish posts (publish_posts)', { exact: true });
  await expect(publishMapping).toBeEnabled();
  await publishMapping.fill('Publish RC Books');
  await expect(publishMapping).toHaveValue('publish_rc_books');
  const roleMap = page.getByRole('group', { name: 'Role-based capabilities' });
  await expect(roleMap.getByRole('combobox', { name: 'Role', exact: true })).toHaveValue('editor');
  const rolePicker = roleMap.locator('.wpe-dd').filter({ has: page.getByRole('listbox', { name: 'Mapped capabilities' }) });
  await expect(rolePicker.getByRole('button', { name: 'Remove Publish posts' })).toBeVisible();
  await rolePicker.locator('.wpe-dd__button').click();
  await rolePicker.getByRole('searchbox', { name: 'Search options' }).fill('Edit posts');
  await rolePicker.locator('.wpe-dd__list').getByRole('option', { name: 'Edit posts', exact: true }).click();
  await rolePicker.getByRole('button', { name: 'Remove Edit posts' }).click();
  await expect(roleMap.getByRole('listbox', { name: 'Mapped capabilities' })).toHaveValues(['publish_posts']);
  await rolePicker.locator('.wpe-dd__list').getByRole('option', { name: 'Edit posts', exact: true }).click();
  await rolePicker.getByRole('searchbox').press('Escape');
  const userMap = page.getByRole('group', { name: 'User-based capabilities' });
  await expect(userMap.getByRole('combobox', { name: 'User', exact: true })).toHaveCount(2);
  await userMap.getByRole('button', { name: 'Add user' }).click();
  await userMap.getByRole('combobox', { name: 'User', exact: true }).last().selectOption('1');
  await userMap.getByRole('listbox', { name: 'Mapped capabilities' }).last().selectOption('read_post');
  await page.locator('summary').filter({ has: page.getByText('REST API Controllers', { exact: true }) }).click();
  await page.locator('#wpessential-cpt-opt-rest_controller').selectOption('_custom');
  const customController = page.getByLabel('Custom PHP class', { exact: true }).first();
  await expect(customController).toBeVisible();
  await customController.fill('Fixture_Books_Controller');
  await page.locator('#wpessential-cpt-locked').selectOption('locked');
  await page.getByRole('button', { name: /^(Save custom post type|Activate Custom Post Type)$/ }).click();

  await expect(page.getByText('Custom post type updated.')).toBeVisible();
  expect(capturedSavePayload, 'The packaged editor should emit a save request.').toBeTruthy();
  expect(capturedSavePayload.id).toBe(seeded.id);
  expect(capturedSavePayload.expected_revision).toBe(1);
  expect(capturedSavePayload.payload.name).toBe('RC Books Updated');
  expect(capturedSavePayload.payload.has_archive).toBe('rc-books');
  expect(capturedSavePayload.payload.rewrite).toEqual({ slug: 'rc/library', with_front: false });
  expect(capturedSavePayload.payload.query_var).toBe('rc_book');
  expect(capturedSavePayload.payload.can_export).toBe(false);
  expect(capturedSavePayload.payload.delete_with_user).toBe(true);
  expect(capturedSavePayload.payload.menu_icon).toBe('dashicons-book-alt');
  expect(capturedSavePayload.payload.supports).toEqual(expect.arrayContaining(['title', 'author', 'editor']));
  expect(capturedSavePayload.payload.locked).toBe(true);
  expect(capturedSavePayload.payload.capabilities).toEqual({ publish_posts: 'publish_rc_books' });
  expect(capturedSavePayload.payload.capability_assignments).toEqual({ publish_posts: { roles: ['editor'], users: [12, 34] }, edit_posts: { roles: ['editor'], users: [] }, read_post: { roles: [], users: [1] } });
  expect(capturedSavePayload.payload.rest_controller).toBe('php:Fixture_Books_Controller');
  expect(capturedSavePayload.payload.custom_supports).toEqual(['reading-time']);
  expect(capturedSavePayload.payload.custom_support_descriptions).toEqual({ 'reading-time': 'Shows estimated reading time.' });
  expect(capturedSavePayload.payload.support_arguments).toEqual({
    editor: {
      provider_id: 'tests.editor-options',
      values: { format_mode: 'plain', max_words: 240, media_buttons: false },
    },
  });
});

test('packaged CPT Builder has zero axe violations in its initial bounded editor', async ({ page }) => {
  await visitCpts(page);

  const results = await new AxeBuilder({ page })
    .include('#wpessential-admin-root')
    .analyze();

  const evidenceDirectory = path.resolve(process.cwd(), 'test-results');
  await fs.mkdir(evidenceDirectory, { recursive: true });
  await fs.writeFile(
    path.join(evidenceDirectory, 'axe-cpt-builder.json'),
    `${JSON.stringify(results, null, 2)}\n`,
    'utf8',
  );

  const summary = results.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    help: violation.help,
    targets: violation.nodes.map((node) => node.target),
  }));

  expect(
    results.violations,
    `Axe violations in WPE-owned CPT Builder:\n${JSON.stringify(summary, null, 2)}`,
  ).toEqual([]);
});

test('CPT list page has WordPress-style views, search and sortable columns', async ({ page }) => {
  const statuses = ['published', 'draft', 'disabled'];
  const definitions = Array.from({ length: 25 }, (_, index) => ({
    id: `22222222-2222-4222-8222-${String(index).padStart(12, '0')}`,
    status: statuses[index % 3],
    revision: index + 1,
    payload: { post_type_key: `list_${index}`, name: `List type ${index}`, singular_name: `List type ${index}` },
  }));
  await visitCpts(page, 'wpessential-post-types');
  await page.route('**/wp-admin/admin-ajax.php', async (route) => {
    const body = new URLSearchParams(route.request().postData() ?? '');
    if (body.get('type') !== 'cpt.list') {
      await route.continue();
      return;
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { definitions } }) });
  });
  await page.getByRole('button', { name: 'Refresh' }).click();

  const rows = page.locator('[data-wpessential-cpt-row]:visible');
  // WordPress, theme and plugin post types are rows of the same table.
  const existing = await page.locator('[data-wpe-existing]').count();
  const showDefault = page.locator('#wpessential-cpt-show-default');
  await expect(showDefault).toBeChecked();
  await showDefault.uncheck();
  await expect(page.locator('[data-wpe-existing]:visible')).toHaveCount(0);
  await showDefault.check();
  await page.getByRole('button', { name: 'Last page' }).first().click();
  await expect(page.locator('[data-wpe-existing]:visible')).toHaveCount(existing);
  await page.getByRole('button', { name: 'First page' }).first().click();
  await expect(rows).toHaveCount(20);
  await expect(page.locator('.wpe-ui-tablenav__count').first()).toHaveText(`${25 + existing} items`);

  // Status views with counts, like WordPress list tables.
  const views = page.getByRole('navigation', { name: 'Filter by status' });
  await expect(views).toContainText(`All${25 + existing}`);
  await views.getByRole('link', { name: /^Draft/ }).click();
  await expect(rows).toHaveCount(8);
  await views.getByRole('link', { name: /^All/ }).click();

  // Search runs on the Search button.
  await page.getByRole('searchbox', { name: 'Search Post Types' }).fill('List type 12');
  await page.getByRole('button', { name: 'Search Post Types' }).click();
  await expect(rows).toHaveCount(1);
  await page.getByRole('searchbox', { name: 'Search Post Types' }).fill('');
  await page.getByRole('button', { name: 'Search Post Types' }).click();
  await expect(rows).toHaveCount(20);

  // Paging: 20 per page with « ‹ n of N › » controls.
  await page.getByRole('button', { name: 'Next page' }).first().click();
  await expect(rows).toHaveCount(5 + existing);
  await page.getByRole('button', { name: 'First page' }).first().click();

  // Sortable columns.
  await page.getByRole('button', { name: 'Table settings' }).click();
  const tableSettings = page.locator('#wpessential-cpt-table-settings-panel');
  await tableSettings.getByRole('checkbox', { name: 'Revision' }).check();
  await tableSettings.getByRole('button', { name: 'Close' }).click();
  const revision = page.locator('thead').getByRole('columnheader', { name: 'Revision' });
  const footerRevision = page.locator('tfoot').getByRole('button', { name: 'Revision', exact: true });
  await page.getByRole('button', { name: 'Next page' }).last().click();
  await expect(rows).toHaveCount(5 + existing);
  await footerRevision.click();
  await expect(rows).toHaveCount(20);
  await expect(revision).toHaveAttribute('aria-sort', 'ascending');
  await expect(footerRevision).toHaveAttribute('data-wpe-sort', 'ascending');
  await expect(footerRevision).toHaveAttribute('aria-description', 'Sorted ascending');
  await revision.getByRole('button').click();
  await expect(footerRevision).toHaveAttribute('data-wpe-sort', 'descending');
  await expect(footerRevision).toHaveAttribute('aria-description', 'Sorted descending');
  await expect(revision).toHaveAttribute('aria-sort', 'descending');
  await expect(rows.first()).toContainText('List type 24');
  await page.locator('tfoot').getByRole('button', { name: 'Name', exact: true }).click();
  await expect(revision).toHaveAttribute('aria-sort', 'none');
  await expect(footerRevision).not.toHaveAttribute('data-wpe-sort');
  await expect(footerRevision).not.toHaveAttribute('aria-description');
  await expect(page.locator('thead [aria-sort="ascending"]')).toHaveCount(1);

  const results = await new AxeBuilder({ page }).include('#wpessential-admin-root').analyze();
  expect(results.violations.map((violation) => violation.id)).toEqual([]);
});

test('shared date range picker shows full months, selects calendar month/year and closes time menus', async ({ page }) => {
  await visitCpts(page, 'wpessential-post-types');
  await page.getByRole('button', { name: 'Table settings' }).click();
  const settings = page.locator('#wpessential-cpt-table-settings-panel');
  await settings.getByRole('checkbox', { name: 'On date' }).check();
  await settings.getByRole('checkbox', { name: 'Date range' }).check();
  await settings.getByRole('button', { name: 'Close' }).click();

  await page.getByRole('button', { name: 'Choose on date' }).click();
  const singleDate = page.getByRole('dialog', { name: 'On date calendar' });
  const singleMonth = singleDate.locator('.wpe-ui-datepicker__month');
  await expect(singleMonth).toContainText(/[A-Z][a-z]+ \d{4}/);
  await singleMonth.click();
  await singleDate.locator('.wpe-ui-datepicker__month-picker select[aria-label="Month"]').selectOption('1');
  await expect(singleMonth).toHaveText(/^February \d{4}$/);
  await singleDate.locator('.wpe-ui-datepicker__month-picker select[aria-label="Year"]').selectOption('2025');
  await expect(singleMonth).toHaveText('February 2025');
  await singleDate.locator('.wpe-ui-datepicker__day').filter({ hasText: /^14$/ }).click();
  await expect(page.getByRole('textbox', { name: 'On date' })).toHaveValue('14/02/2025');

  await page.getByRole('button', { name: 'Choose date range' }).click();
  const picker = page.getByRole('dialog', { name: 'Date range' });
  await expect(picker.locator('.wpe-ui-date-range__months')).toContainText(/[A-Z][a-z]+ \d{4} – [A-Z][a-z]+ \d{4}/);

  const firstMonthTitle = picker.locator('.wpe-ui-date-range__month-title').first();
  await firstMonthTitle.click();
  const firstMonthPicker = picker.locator('.wpe-ui-date-range__month-picker').first();
  await firstMonthPicker.locator('select[aria-label="Month"]').selectOption('1');
  await expect(firstMonthPicker).toBeHidden();
  const updatedFirstMonthTitle = picker.locator('.wpe-ui-date-range__month-title').first();
  await updatedFirstMonthTitle.click();
  const updatedFirstMonthPicker = picker.locator('.wpe-ui-date-range__month-picker').first();
  await updatedFirstMonthPicker.locator('select[aria-label="Year"]').selectOption('2025');
  await expect(updatedFirstMonthPicker).toBeHidden();
  await expect(picker.locator('.wpe-ui-date-range__months')).toHaveText('February 2025 – March 2025');
	// Select ISO-keyed day cells so rerendering both month grids cannot make the end-day ambiguous.
  await picker.locator('[data-date="2025-02-01"]').click();
  await expect(picker.locator('[data-date="2025-02-03"]')).toBeVisible();
  await picker.locator('[data-date="2025-02-03"]').click();
  await expect(picker.locator('.wpe-ui-date-range__months')).toHaveText('01/02/2025 – 03/02/2025');
  await expect(page.getByRole('textbox', { name: 'Date range' })).toHaveValue('01/02/2025 – 03/02/2025');

  const startTime = picker.getByRole('button', { name: /Start time.*Choose time/ });
  const timeMenu = picker.locator('.wpe-ui-timepicker__panel').first();
  await startTime.click();
  await expect(timeMenu).toBeVisible();
  await startTime.click();
  await expect(timeMenu).toBeHidden();
  await startTime.press('Escape');
  await expect(picker).toBeHidden();

  const openSettings = page.getByRole('button', { name: 'Table settings' });
  const onDate = settings.getByRole('checkbox', { name: 'On date', exact: true });
  const range = settings.getByRole('checkbox', { name: 'Date range', exact: true });
  await openSettings.click();
  await onDate.uncheck();
  await range.uncheck();
  await range.press('Escape');
  await expect(settings).toBeHidden();
  await expect(openSettings).toBeFocused();
  await page.getByRole('button', { name: 'Filter', exact: true }).click();
  await openSettings.click();
  await onDate.check();
  await range.check();
  await settings.getByRole('button', { name: 'Close' }).click();
  const dateInput = page.getByRole('textbox', { name: 'On date' });
  await expect(dateInput).toHaveValue('');
  await expect(dateInput).not.toHaveAttribute('data-date-key');
  await expect(page.getByRole('textbox', { name: 'Date range' })).toHaveValue('');
  const chooseDate = page.getByRole('button', { name: 'Choose on date' });
  await chooseDate.click();
  await expect(chooseDate).toHaveAttribute('aria-expanded', 'true');
  await expect(singleMonth).toHaveAttribute('aria-expanded', 'false');
  await singleMonth.click();
  await singleMonth.press('Escape');
  await expect(singleMonth).toHaveAttribute('aria-expanded', 'false');
  await expect(singleDate).toBeVisible();
  await singleMonth.press('Escape');
  await expect(chooseDate).toBeFocused();
  await expect(chooseDate).toHaveAttribute('aria-expanded', 'false');
  await openSettings.click();
  await settings.getByRole('button', { name: 'Reset to Default' }).click();
  await expect(onDate).not.toBeChecked();
  await expect(range).not.toBeChecked();
  await page.reload();
  await openSettings.click();
  await expect(onDate).not.toBeChecked();
  await expect(range).not.toBeChecked();
});

test('CPT list trashes, restores, locks and deletes like WordPress, with our confirm dialog', async ({ page }) => {
  const make = (index, status, extra = {}) => ({
    id: `33333333-3333-4333-8333-${String(index).padStart(12, '0')}`,
    status,
    revision: 1,
    payload: { post_type_key: `del_${index}`, name: `Delete type ${index}`, singular_name: `Delete type ${index}`, ...extra },
  });
  let definitions = [make(1, 'draft'), make(2, 'draft', { locked: true }), make(3, 'disabled', { trashed: true }), make(4, 'draft', { trashed: true })];
  const calls = [];
  await visitCpts(page, 'wpessential-post-types');
  await page.route('**/wp-admin/admin-ajax.php', async (route) => {
    const body = new URLSearchParams(route.request().postData() ?? '');
    const type = body.get('type') ?? '';
    if (type === 'cpt.list') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { definitions } }) });
      return;
    }
    if (['cpt.trash', 'cpt.restore', 'cpt.lock', 'cpt.delete'].includes(type)) {
      const input = JSON.parse(body.get('payload_json') ?? '{}');
      calls.push([type, input]);
      definitions = definitions.flatMap((definition) => {
        if (definition.id !== input.id) return [definition];
        if (type === 'cpt.delete') return [];
        const payload = { ...definition.payload };
        if (type === 'cpt.trash') payload.trashed = true;
        if (type === 'cpt.restore') delete payload.trashed;
        if (type === 'cpt.lock') payload.locked = input.locked;
        return [{ ...definition, revision: definition.revision + 1, payload }];
      });
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) });
      return;
    }
    await route.continue();
  });
  await page.getByRole('button', { name: 'Refresh' }).click();

  const views = page.locator('.wpe-ui-views');
  await expect(views).toContainText(`All${2 + (await page.locator('[data-wpe-existing]').count())}`);
  await expect(views).toContainText('Locked1');
  await expect(views).toContainText('Trash2');
  const row = (index) => page.locator(`tr[data-wpessential-cpt-row="${make(index).id}"]`);
  await expect(row(2)).toContainText('Locked');
  await expect(row(2).getByRole('button', { name: 'Trash' })).toBeDisabled();

  // Trash asks in our own dialog; Cancel changes nothing.
	await clickRowAction(row(1), 'Trash');
  const dialog = page.locator('dialog.wpe-ui-dialog');
  await expect(dialog).toContainText('Move this custom post type to the Trash?');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  expect(calls).toEqual([]);
	await clickRowAction(row(1), 'Trash');
  await dialog.getByRole('button', { name: 'Move to Trash' }).click();
  await expect(page.getByText('1 custom post type moved to the Trash.')).toBeVisible();

  // Unlock (no confirmation needed).
	await clickRowAction(row(2), 'Unlock');
  await expect(page.getByText('1 custom post type unlocked.')).toBeVisible();

  // Trash view: Restore one, then bulk-delete the rest permanently.
  await views.getByRole('link', { name: /^Trash/ }).click();
	await clickRowAction(row(4), 'Restore');
  await expect(page.getByText('1 custom post type restored.')).toBeVisible();
  await page.locator('thead .wpe-ui-table__check input').check();
  await page.getByRole('combobox', { name: 'Bulk actions' }).first().selectOption('delete');
  await page.getByRole('button', { name: 'Apply' }).first().click();
  await expect(dialog).toContainText('Delete 2 custom post types permanently?');
  await dialog.getByRole('button', { name: 'Delete permanently' }).click();
  await expect(page.getByText('2 custom post types deleted permanently.')).toBeVisible();
  expect(calls.map(([type]) => type)).toEqual(['cpt.trash', 'cpt.lock', 'cpt.restore', 'cpt.delete', 'cpt.delete']);
  expect(calls[1][1]).toEqual({ id: make(2).id, expected_revision: 1, locked: false });
  await expect(page.locator('tfoot')).toContainText('Revision');
});

test('CPT editor fills the singular name, key and labels from the plural name, with counters', async ({ page }) => {
  await visitCpts(page);
  await expect(page.locator('#wpessential-cpt-name-count')).toHaveText('0/20');
  await expect(page.locator('#wpessential-cpt-singular-count')).toHaveText('0/20');
  await page.getByRole('textbox', { name: 'Plural name', exact: true }).fill('Movies');
  await expect(page.locator('#wpessential-cpt-name-count')).toHaveText('6/20');
  await expect(page.locator('#wpessential-cpt-singular-count')).toHaveText('5/20');
  await expect(page.getByRole('textbox', { name: 'Singular name', exact: true })).toHaveValue('Movie');
  await expect(page.getByLabel('Post type key')).toHaveValue('movie');
  await expect(page.locator('#wpessential-cpt-key-count')).toHaveText('5 / 20');
  await expect(page.locator('#wpessential-cpt-label-add_new_item')).toHaveValue('Add New Movie');
  await expect(page.locator('#wpessential-cpt-label-not_found')).toHaveValue('No movies found.');
  await page.getByRole('radio', { name: 'Advanced', exact: true }).click();
  const labelsSummary = page.locator('summary').filter({ has: page.getByText('Labels', { exact: true }) });
  await labelsSummary.click();
  await expect(labelsSummary.locator('.wpe-ui-builder-workspace__count')).toBeVisible();
  const headerOrder = await labelsSummary.locator('.wpessential-cpt-section-regenerate, .wpessential-cpt-section-reset, .wpe-ui-builder-workspace__count').evaluateAll((nodes) => nodes.map((node) => node.className));
  expect(headerOrder[0]).toContain('section-regenerate');
  expect(headerOrder[1]).toContain('section-reset');
  expect(headerOrder[2]).toContain('__count');
  await expect(labelsSummary.getByRole('button', { name: 'Reset all Labels options to their defaults' })).toBeVisible();
  await expect(page.locator('#wpessential-cpt-label-add_new_item-count')).toHaveText('13/30');
  const addLabel = page.locator('#wpessential-cpt-label-add_new_item');
  const state = page.locator('#wpessential-cpt-label-add_new_item-label-state');
  await expect(state).toHaveText('Generated');
  await addLabel.fill('Create Movie');
  await expect(state).toHaveText('Explicit override');
  await page.locator('#wpessential-cpt-opt-automatic_labels').selectOption('false');
  await expect(addLabel).toHaveValue('Create Movie');
  await expect(page.locator('#wpessential-cpt-label-not_found')).toHaveValue('');
  await page.locator('#wpessential-cpt-opt-automatic_labels').selectOption('true');
  await page.getByRole('button', { name: 'Regenerate missing labels' }).click();
  await expect(addLabel).toHaveValue('Create Movie');
  await addLabel.fill('');
  await page.getByRole('button', { name: 'Regenerate missing labels' }).click();
  await expect(addLabel).toHaveValue('Add New Movie');
  await expect(page.locator('.wpe-ui-autofill-actions')).toHaveCount(0);
  await page.locator('#wpessential-cpt-opt-automatic_labels').selectOption('true');
  await expect(addLabel).toHaveValue('Add New Movie');
  await expect(state).toHaveText('Generated');
  await expect(page.locator('[data-wpessential-cpt-opt="show_ui"] option[value=""]')).toHaveText('Default: Yes (as Public)');
});

test('CPT editor wizard mode walks one section per step with explanations', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await visitCpts(page);
  await page.getByRole('switch', { name: 'Wizard mode' }).check();
  const wizard = page.locator('.wpe-ui-wizard');
  await expect(wizard).toContainText('Step 1 of 3');
  await expect(wizard.locator('.wpe-ui-wizard__title')).toHaveText('Basics');
  await expect(page.getByRole('textbox', { name: 'Plural name', exact: true })).toBeVisible();
  await expect(page.getByRole('switch', { name: 'Public' })).toBeHidden();

  await page.getByRole('button', { name: 'Next →' }).click();
  await expect(wizard.locator('.wpe-ui-wizard__title')).toHaveText('Behavior');
  const publicSwitch = page.getByRole('switch', { name: 'Public' });
  await expect(publicSwitch).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Plural name', exact: true })).toBeHidden();
  const steps = page.getByRole('list', { name: 'Wizard steps' });
  const stage = page.locator('.wpe-ui-cpt-wizard-stage');
  expect((await steps.boundingBox()).x).toBeLessThan((await stage.boundingBox()).x);
  await expect(steps.locator('[aria-current="step"]')).toHaveText(/Behavior/);
  await expect(steps.locator('[data-state="done"] .wpe-ui-wizard__dot')).toHaveText('✓');
  await expect(steps.getByRole('button')).toHaveCount(0);
  expect((await wizard.boundingBox()).x).toBeLessThan((await stage.boundingBox()).x);
  expect((await wizard.boundingBox()).y).toBeLessThan((await stage.boundingBox()).y);
  const footer = page.locator('.wpe-ui-cpt-wizard-layout > .wpe-ui-wizard__nav');
  await expect(footer).toHaveCSS('position', 'sticky');
  const fields = stage.locator('.wpessential-cpt-options--behavior');
  expect((await fields.boundingBox()).width).toBeCloseTo((await stage.boundingBox()).width, -1);
  await steps.getByText('Behavior').click();
  await expect(wizard).toContainText('Step 2 of 3');
  await page.getByRole('button', { name: '← Previous' }).click();
  await expect(wizard).toContainText('Step 1 of 3');
  await page.getByRole('button', { name: 'Next →' }).click();
  await expect(stage.locator('details[open] > summary')).toBeHidden();

  // More steps at the Advanced level.
  await page.getByRole('radio', { name: 'Advanced', exact: true }).click();
  await expect(wizard).toContainText('Step 2 of 9');
  await steps.getByText('Labels', { exact: true }).click();
  await expect(wizard).toContainText('Step 2 of 9');
  await page.evaluate(() => window.scrollTo(0, 240));
  await page.getByRole('button', { name: 'Next →' }).click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expectThreeSupportColumns(page);
  const support = stage.locator('.wpessential-cpt-custom-support');
  await expect(support).toBeVisible();
  expect((await support.boundingBox()).width).toBeCloseTo((await stage.boundingBox()).width, -1);
  const footerBox = await footer.boundingBox();
  expect(footerBox.y + footerBox.height).toBeLessThanOrEqual(901);
  for (let step = 3; step < 7; step += 1) await page.getByRole('button', { name: 'Next →' }).click();
  await expect(page.locator('.wpe-ui-cpt-wizard-layout > .wpe-ui-wizard__nav').getByRole('button', { name: 'Reset all Labels options to their defaults' })).toBeVisible();
  await expect(stage.locator('details[open] > summary')).toBeHidden();

  await page.getByRole('switch', { name: 'Wizard mode' }).uncheck();
  await expect(page.getByRole('textbox', { name: 'Plural name', exact: true })).toBeVisible();
  await expect(wizard).toBeHidden();
});

test('CPT workspace keeps Basics and sticky settings while section counts follow the level', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1080 });
  await visitCpts(page);
  const form = page.locator('#wpessential-cpt-form');
  const sidebar = form.getByRole('complementary', { name: 'Editor settings' });
  const sections = form.locator('.wpe-ui-builder-workspace__option-panels');
  await expect(sidebar.getByLabel('Status')).toBeVisible();
  const publishing = sidebar.getByRole('region', { name: 'Publishing', exact: true });
  const preferences = sidebar.getByRole('region', { name: 'Editor preferences' });
  const activity = sidebar.getByRole('region', { name: 'Revision & activity' });
  const tools = sidebar.getByRole('region', { name: 'Export & tools' });
  await expect(publishing.getByLabel('Status')).toBeVisible();
  await expect(publishing.getByRole('button', { name: /^(Save custom post type|Activate Custom Post Type)$/, exact: true })).toBeVisible();
  await expect(publishing.getByRole('button', { name: 'Validate', exact: true })).toBeVisible();
  await expect(publishing.locator('#wpessential-cpt-locked')).toBeVisible();
  await expect(preferences.getByRole('radio', { name: 'Essential', exact: true })).toBeChecked();
  await expect(form.locator('.wpe-ui-panel__head').getByRole('switch', { name: 'Wizard mode', exact: true })).toBeVisible();
  await expect(form.locator('.wpe-ui-panel__head')).not.toContainText('Show one section at a time');
  await expect(activity.getByText('Revisions: not saved yet', { exact: true })).toBeVisible();
  await expect(activity.getByRole('button', { name: 'Revision history' })).toBeDisabled();
  await expect(tools.getByRole('button', { name: 'Export PHP code' })).toBeDisabled();
  await expect(tools.getByRole('button', { name: 'Export JSON' })).toBeDisabled();
  await expect(publishing.getByRole('button', { name: 'Reset to Default' })).toBeVisible();
  expect(await sidebar.locator('[data-wpe-builder-card]').evaluateAll(cards => cards.map(card => card.dataset.wpeBuilderCard))).toEqual(['preferences', 'publishing', 'activity', 'tools']);
  expect(await publishing.locator('.wpe-ui-builder__actions button:visible').evaluateAll(buttons => buttons.map(button => button.id || button.textContent.trim()))).toEqual(['wpessential-cpt-save', 'Reset to Default', 'wpessential-cpt-validate']);
  await expect(sidebar.getByRole('radio', { name: 'Essential', exact: true })).toBeChecked();
  const essentialHelp = sidebar.getByRole('button', { name: 'About Essential' });
  await essentialHelp.hover();
  const essentialTip = sidebar.getByRole('tooltip').filter({ hasText: 'What most sites need' });
  await expect(essentialTip).toBeVisible();
  const helpBox = await essentialHelp.boundingBox();
  const tipBox = await essentialTip.boundingBox();
  expect(tipBox.y - (helpBox.y + helpBox.height)).toBeCloseTo(8, 0);
  expect(helpBox.x + helpBox.width / 2).toBeGreaterThan(tipBox.x);
  expect(helpBox.x + helpBox.width / 2).toBeLessThan(tipBox.x + tipBox.width);
  await expect(sidebar.getByRole('button', { name: 'About Protection' })).toHaveCount(0);
  await expect(publishing.getByText('Locked entries cannot be deleted', { exact: false })).toBeVisible();
  await expect(sidebar.getByText('Revisions: not saved yet', { exact: true })).toBeVisible();
  await expect(sidebar.locator('#wpessential-cpt-locked')).toBeVisible();
  await expect(sidebar.getByRole('button', { name: 'Validate' })).toBeVisible();
  await expect(form.locator('.wpe-ui-panel__head').getByRole('switch', { name: 'Wizard mode' })).toBeVisible();
  await expect(form.locator('.wpe-ui-builder-workspace__rail')).toHaveCSS('position', 'sticky');
  const optionGrid = form.locator('.wpe-ui-builder-workspace__options');
  const sectionNavigation = optionGrid.locator('.wpe-ui-builder-workspace__navigation');
  await expect(form.locator('.wpe-ui-cpt-main-column > .wpe-ui-panel__head:first-child').getByRole('heading', { name: 'Add custom post type' })).toBeVisible();
  await expect(form.locator('.wpe-ui-builder-workspace__main > [data-wpe-builder-basics]')).toBeVisible();
  await expect(page.locator('#wpcontent')).toHaveCSS('padding-left', '0px');
  await expect(page.locator('.wpe-ui.wrap')).toHaveCSS('padding-left', '40px');
  await expect(page.locator('.wpe-ui-topbar')).toHaveCSS('padding-left', '40px');
  await expect(form.locator('.wpe-ui-builder-workspace__other-options')).not.toContainText('Other options');
  await expect(sectionNavigation).toBeHidden();
  await expect(sidebar.locator('.wpe-ui-builder-workspace__navigation')).toHaveCount(0);
  await expect(sectionNavigation).toHaveCSS('position', 'sticky');
  await expect(optionGrid.locator('.wpe-ui-builder-workspace__option-panels')).toBeVisible();
  await expect(form.locator('label[for="wpessential-cpt-name"] .wpe-ui-required-mark')).toHaveCount(1);
  await expect(form.locator('label[for="wpessential-cpt-description"] .wpe-ui-required-mark')).toHaveCount(0);
  await expect(form.locator('#wpessential-cpt-description')).toHaveJSProperty('tagName', 'TEXTAREA');
  const basics = form.locator('[data-wpe-builder-basics] .wpessential-cpt-grid');
  for (const field of ['name', 'singular', 'key', 'description']) {
    await expect(basics.locator(`#wpessential-cpt-${field}-count`)).toBeVisible();
    await expect(basics.locator(`#wpessential-cpt-${field}`)).toHaveAttribute('aria-describedby', /wpe-cpt-option-description/);
  }
  await expect(basics.locator('#wpessential-cpt-name-count')).toHaveCSS('position', 'static');
  await expect(basics.locator('.wpe-ui-field').first()).toHaveCSS('border-bottom-width', '1px');
  await expect(basics.locator('.wpe-ui-field').last()).toHaveCSS('border-bottom-width', '1px');
  expect(await sections.locator('> details').count()).toBeGreaterThan(0);
  await expect(sections.locator('> details[open]')).toHaveCount(0);
  const visibility = sections.locator('> details').filter({ hasText: 'Visibility' });
  await expect(visibility.locator('.wpe-ui-badge')).toHaveText('4');
  await visibility.locator('> summary').click();
  await expect(page.getByRole('switch', { name: 'Public' })).toBeVisible();
  await expect(page.getByRole('switch', { name: 'Public' }).locator('xpath=..')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(page.getByRole('switch', { name: 'Public' })).toHaveCSS('width', '38px');
  const behaviorRow = form.locator('.wpessential-cpt-behavior-row').first();
  await expect(behaviorRow.locator('.wpessential-cpt-behavior-copy .wpe-ui-builder-option-description')).toBeVisible();
  await expect(behaviorRow.locator(':scope > .wpessential-cpt-behavior-switch')).toBeVisible();
  await expect(page.getByRole('switch', { name: 'Public', exact: true })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Plural name', exact: true })).toBeVisible();
  const supports = sections.locator('> details').filter({ has: page.locator('summary').getByText('Supports', { exact: true }) });
  await expect(supports.locator('.wpe-ui-badge')).toHaveText('5');
  await supports.locator('> summary').click();
  await expect(page.getByRole('textbox', { name: 'Plural name', exact: true })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Title', exact: true })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Title', exact: true }).locator('xpath=..')).toHaveCSS('border-top-width', '0px');
  await expect(page.getByRole('checkbox', { name: 'Notes', exact: true })).toBeVisible();
  await expectThreeSupportColumns(page);
  await expect(page.getByRole('checkbox', { name: 'Notes', exact: true }).locator('xpath=..')).toHaveCSS('border-inline-start-width', '0px');
  await form.locator('#wpessential-cpt-custom-support-name').fill('editor-notes-test');
  await form.getByLabel('Support description (optional)', { exact: true }).fill('Adds private notes to the editor.');
  await supports.getByRole('button', { name: 'Add support' }).click();
  await expect(supports.getByRole('checkbox', { name: 'Editor Notes Test', exact: true })).toBeChecked();
  const coreLast = supports.locator('[data-wpessential-cpt-support]:visible').last();
  const customBox = await supports.getByRole('checkbox', { name: 'Editor Notes Test', exact: true }).boundingBox();
  const coreBox = await coreLast.locator('xpath=ancestor::label[1]').boundingBox();
  expect(customBox).not.toBeNull();
  expect(coreBox).not.toBeNull();
  expect(customBox.y).toBeGreaterThanOrEqual(coreBox.y);
  const addPanel = await supports.locator('.wpessential-cpt-custom-support').boundingBox();
  expect(addPanel).not.toBeNull();
  expect(addPanel.y).toBeGreaterThan(customBox.y);
  await expect(supports.getByRole('checkbox', { name: 'Editor Notes Test', exact: true })).toHaveAccessibleDescription('Adds private notes to the editor.');
  await expect(supports.getByRole('button', { name: 'Remove Editor Notes Test support' })).toHaveClass(/wpe-ui-button--danger/);
  const gridCells = await supports.locator('.wpessential-cpt-custom-support__entry, .wpessential-cpt-custom-support').evaluateAll((items) => items.map((item) => getComputedStyle(item).gridColumn));
  expect(gridCells).toEqual(['auto', '1 / -1']);
  await supports.getByRole('checkbox', { name: 'Editor Notes Test', exact: true }).uncheck();
  await form.locator('#wpessential-cpt-custom-support-name').fill('second-custom-feature');
  await supports.getByRole('button', { name: 'Add support' }).click();
  await expect(supports.getByRole('checkbox', { name: 'Editor Notes Test', exact: true })).not.toBeChecked();
  await expect(supports.getByRole('checkbox', { name: 'Second Custom Feature', exact: true })).toBeChecked();
  await expect(supports.locator('.wpessential-cpt-custom-support__list').locator('xpath=preceding-sibling::*[1]')).toHaveClass(/wpe-ui-checks__more/);
  await page.getByRole('checkbox', { name: 'Title', exact: true }).uncheck();
  await sidebar.getByRole('radio', { name: 'Advanced', exact: true }).click();
  await expect(supports.locator('.wpe-ui-badge')).toHaveText('15');
  await sections.locator('> details > summary').filter({ has: page.getByText('Permalink', { exact: true }) }).click();
  await expect(page.getByLabel('Pretty permalinks')).toBeVisible();
  const permalinks = sections.locator('details').filter({ has: page.locator('summary').getByText('Permalink', { exact: true }) });
  await expect(permalinks.getByLabel('Feed permalinks')).toBeAttached();
  const rest = sections.locator('details').filter({ has: page.locator('summary').getByText('REST API Controllers', { exact: true }) });
  await expect(rest.getByLabel('REST namespace')).toBeAttached();
  const appearance = sections.locator('details').filter({ has: page.locator('summary').getByText('Appearance', { exact: true }) });
  await appearance.locator('summary').click();
  await expect(appearance.locator('[data-wpessential-dashicon="dashicons-admin-post"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(appearance.getByRole('button', { name: 'No icon', exact: true })).toHaveCount(0);
  await page.route('**/test-menu-icon.svg', (route) => route.fulfill({
    contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="blue"/></svg>',
  }));
  await page.evaluate(() => {
    window.wp.media = () => {
      let select;
      return {
        on: (_event, listener) => { select = listener; },
        open: () => select(),
        state: () => ({ get: () => ({ first: () => ({ toJSON: () => ({ url: location.origin + '/test-menu-icon.svg' }) }) }) }),
      };
    };
  });
  await appearance.getByRole('radio', { name: 'Image or SVG' }).check();
  await appearance.getByRole('button', { name: 'Choose from Media Library' }).click();
  const mediaPreview = appearance.locator('.wpessential-cpt-menu-icon-picker__media-preview img');
  await expect(mediaPreview).toBeVisible();
  await expect(mediaPreview).toHaveAttribute('src', /test-menu-icon.svg$/);

  await expect(supports.locator('[data-wpessential-cpt-support="title"]')).not.toBeChecked();
  await sidebar.getByRole('radio', { name: 'Expert', exact: true }).click();
  const templates = sections.locator('> details').filter({ has: page.locator('summary').getByText('Templates', { exact: true }) });
  await expect(templates).toBeVisible();
  await sidebar.getByRole('radio', { name: 'Essential', exact: true }).click();
  await expect(templates).toBeHidden();
  await expect(supports.locator('.wpe-ui-badge')).toHaveText('7');
  await form.locator('.wpe-ui-panel__head').getByRole('switch', { name: 'Wizard mode' }).check();
  await expect(sections.locator('> details[open]')).toHaveCount(0);
  await expect(form.locator('.wpe-ui-builder-workspace__navigation').getByRole('list', { name: 'Wizard steps' })).toBeVisible();
  await expect(page.locator('.wpe-ui-wizard__title')).toHaveText('Basics');
  await form.locator('.wpe-ui-panel__head').getByRole('switch', { name: 'Wizard mode' }).uncheck();
  await expect(sections.locator('> details').first()).toBeVisible();
  await page.setViewportSize({ width: 760, height: 900 });
  await expect(form.locator('.wpe-ui-builder-workspace__rail')).toHaveCSS('position', 'static');
  await expect(sectionNavigation).toBeHidden();
  await expectFullBuilderWidth(page.locator('#wpessential-admin-root'), '.wpe-ui-builder__editor');
});


test('CPT validation report has accessible dismiss and flat disclosure', async ({ page }) => {
  await visitCpts(page);
  await page.getByRole('textbox', { name: 'Plural name', exact: true }).fill('Report Books');
  await page.getByLabel('Post type key').fill('report_book');
  await page.getByRole('button', { name: 'Validate' }).click();
  const report = page.locator('#wpessential-cpt-validation');
  await expect(report).toBeVisible();
  await expect(report).toBeFocused();
  await expect(report.locator('summary')).toBeVisible();
  await report.locator('summary').click();
  await expect(report.locator('details')).toHaveAttribute('open', '');
  await report.getByRole('button', { name: 'Dismiss validation report' }).click();
  await expect(report).toBeHidden();
  await expect(page.getByRole('button', { name: 'Validate' })).toBeFocused();
  await page.getByRole('button', { name: 'Validate' }).click();
  await expect(report).toBeVisible();
});

test('taxonomy assignments filter without losing selections and permission panels fill their section', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await visitCpts(page);
  const wizardToggle = page.getByRole('switch', { name: 'Wizard mode' });
  if (await wizardToggle.isChecked()) await wizardToggle.uncheck();
  await page.getByRole('radio', { name: 'Expert', exact: true }).click();
  const assignments = page.locator('details').filter({ has: page.locator('summary').getByText('Taxonomies', { exact: true }) });
  await assignments.locator('> summary').click();
  const category = assignments.locator('[data-wpessential-cpt-taxonomy="category"]');
  await category.check();
  await expect(category).not.toHaveClass(/regular-text|wpe-ui-input/);
  await expect(category).toHaveCSS('height', '16px');
  const search = assignments.getByRole('searchbox', { name: 'Search taxonomies' });
  await search.fill('post_tag');
  await expect(assignments.locator('[data-wpessential-cpt-taxonomy="post_tag"]')).toBeVisible();
  await expect(category).toBeHidden();
  await search.fill('');
  await expect(category).toBeVisible();
  await expect(category).toBeChecked();
  for (const title of ['Permissions', 'Capability map']) {
    const section = page.locator('details').filter({ has: page.locator('summary').getByText(title, { exact: true }) });
    await section.locator('> summary').click();
    const panel = section.locator(':scope > fieldset');
    const grid = panel.locator(':scope > .wpe-ui-field-grid');
    const panelBox = await panel.boundingBox();
    const gridBox = await grid.boundingBox();
    const contentWidth = await panel.evaluate((element) => element.clientWidth - parseFloat(getComputedStyle(element).paddingLeft) - parseFloat(getComputedStyle(element).paddingRight));
    expect(Math.abs(gridBox.width - contentWidth)).toBeLessThanOrEqual(2);
  }
});

test('native post type preview uses the draft-only import dialog', async ({ page }) => {
  await visitCpts(page, 'wpessential-post-types');
  await page.locator('[data-wpe-cptui-import]').click();
  const dialog = page.locator('dialog.wpe-ui-cptui-import');
  const source = dialog.locator('textarea');
  const record = {
    schemaVersion: 1, kind: 'post_type', key: 'native_book', revision: 9, warnings: [],
    arguments: { labels: { name: 'Books', singular_name: 'Book' }, public: true, supports: ['title'] }
  };
  await source.fill(JSON.stringify(record));
  await dialog.getByRole('button', { name: 'Preview import' }).click();
  const create = dialog.getByRole('button', { name: 'Create draft' });
  await expect(create).toBeEnabled();
  await expect(dialog.getByLabel('Import preview report')).toContainText('native_book');
  await source.fill(JSON.stringify({ ...record, kind: 'taxonomy' }));
  await expect(create).toBeDisabled();
  await dialog.getByRole('button', { name: 'Preview import' }).click();
  await expect(dialog.getByRole('status')).toContainText('Import blocked');
  await dialog.getByRole('button', { name: 'Close' }).click();
});

test('cpt shared controls restore their appearance after interaction', async ({ page }, testInfo) => {
  await compareBuilderStates(page, testInfo, 'cpt', () => visitCpts(page, 'wpessential-post-types'), () => visitCpts(page));
});

test('cpt shared controls match the pinned builder frontend', async ({ page }, testInfo) => {
  await compareHistoricalBuilder(page, testInfo, 'cpt', () => visitCpts(page, 'wpessential-post-types'), () => visitCpts(page));
});

test('managed Custom Code uses the shared editor for draft creation, reset and revision updates', async ({ page }, testInfo) => {
  // SQLite Playground lacks the MySQL-only editor routes. Use the real PHP
  // markup and isolate transport in this browser context only.
  await page.addInitScript(() => {
    if (new URL(location.href).searchParams.get('page') !== 'wpessential-custom-code') return;
    const setup = () => {
      const config = document.getElementById('wpe-ui-ajax');
      if (config?.textContent && !config.dataset.fixture) {
        const data = JSON.parse(config.textContent);
        for (const key of ['custom-code.list', 'custom-code.editor', 'custom-code.lifecycle']) data.nonces[key] = 'browser-fixture';
        config.dataset.fixture = '1';
        config.textContent = JSON.stringify(data);
      }
      const template = document.getElementById('wpe-browser-draft');
      const panel = document.querySelector('[data-wpe-custom-code-list-panel]');
      if (panel && template?.content.querySelector('[data-wpe-managed-editor-feedback]') && !document.querySelector('[data-wpe-managed-editor]')) {
        panel.append(template.content.querySelector('button'));
        panel.after(template.content.querySelector('[data-wpe-managed-editor]'));
      }
    };
    const observer = new MutationObserver(setup);
    observer.observe(document, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', () => { setup(); observer.disconnect(); }, { once: true });
  });
  let draft;
  await page.route('**/admin-ajax.php*', async route => {
    const body = new URLSearchParams(route.request().postData() ?? '');
    if (body.get('nonce') !== 'browser-fixture') return route.continue();
    const payload = JSON.parse(body.get('payload_json'));
    const reply = data => route.fulfill({ json: { success: true, data } });
    if (body.get('type') === 'custom-code.list') {
      return reply({ items: draft ? [{ ...draft, shortcode_key: 'wpecc_browser1' }] : [], total: draft ? 1 : 0, page: 1, total_pages: 1, views: { all: draft ? 1 : 0 } });
    }
    if (body.get('type') === 'custom-code.lifecycle') {
      expect(payload.id).toBe(draft.id);
      expect(payload.expected_revision).toBe(draft.revision_no);
      expect(['activate', 'disable', 'lock', 'unlock', 'trash']).toContain(payload.operation);
      if (['lock', 'unlock'].includes(payload.operation)) draft.is_locked = payload.operation === 'lock';
      else draft.status = { activate: 'active', disable: 'inactive', trash: 'trash' }[payload.operation];
      draft.revision_no++;
      return reply({ id: draft.id, revision: draft.revision_no, status: draft.status, is_locked: draft.is_locked });
    }
    expect(body.get('type')).toBe('custom-code.editor');
    if (payload.operation === 'validate') return reply({ valid: true });
    if (payload.operation === 'export-php') return reply({ code: "add_action( 'wp_head', static function () {} );" });
    if (payload.operation === 'history') return reply({ items: [
      { revision_no: 2, reason: 'edit', created_at: '2026-12-20 10:00:00' },
      { revision_no: 1, reason: 'create', created_at: '2026-12-20 09:00:00' },
    ] });
    if (payload.operation === 'compare') return reply({ ...draft, revision_no: 1, description: 'Initial revision' });
    if (payload.operation === 'restore') {
      expect(payload).toMatchObject({ id: draft.id, expected_revision: 2, number: 1, confirmed: true });
      draft = { ...draft, status: 'draft', revision_no: 3, description: 'Initial revision' };
      return reply(draft);
    }
    if (payload.operation === 'email') throw new Error('Cancelled email must not be sent');
    if (payload.operation === 'save') {
      expect(payload.record.expected_revision).toBe(draft?.revision_no);
      expect(payload.record.id).toBe(draft?.id);
      if (draft) {
        expect(payload.record).not.toHaveProperty('display_rules');
        expect(payload.record).not.toHaveProperty('breakpoint_ids');
      }
      draft = { ...draft, ...payload.record, id: 'browser1', status: payload.record.save_status, revision_no: (draft?.revision_no ?? 0) + 1, is_locked: payload.record.lock_on_save === true };
    } else {
      expect(payload.id).toBe(draft.id);
    }
    return reply(draft);
  });
  const response = await page.goto(playground.serverUrl + '/wp-admin/admin.php?page=wpessential-custom-code');
  expect(response?.ok()).toBe(true);
  const add = page.locator('[data-wpe-managed-add]');
  const form = page.locator('#wpessential-custom-code-form');
  const field = key => form.locator('#wpessential-custom-code-' + key);
  const reset = form.getByRole('button', { name: 'Reset to Default', exact: true });
  const save = form.getByRole('button', { name: 'Save draft', exact: true });
  await expect(page.locator('[data-wpe-custom-code-list]')).toHaveAttribute('data-wpe-custom-code-lifecycle', 'ready');
  await expect(add).toBeVisible();
  const importButton = page.locator('[data-wpe-custom-code-list-panel] [data-wpe-cptui-import]');
  await importButton.click();
  const importer = page.getByRole('dialog', { name: 'Import Custom Code' });
  const json = JSON.stringify({ module: 'custom-code', version: 1, record: { name: 'Dropped', language: 'css', source_code: 'body { color: red; }', priority: 10 } });
  await importer.evaluate((dialog, value) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([value], 'snippet.json', { type: 'application/json' }));
    dialog.dispatchEvent(new DragEvent('drop', { dataTransfer: transfer, bubbles: true, cancelable: true }));
  }, json);
  await expect(importer.locator('textarea')).toHaveValue(json);
  await importer.getByRole('button', { name: 'Preview import' }).click();
  await expect(importer.getByRole('button', { name: 'Create draft' })).toBeEnabled();
  await importer.getByRole('button', { name: 'Close' }).click();
  await add.click();
  await expect(form).toBeVisible();
  await expect(field('name')).toBeFocused();
  await expect(field('status')).toHaveValue('draft');
  await expect(field('status').locator('option')).toHaveCount(3);
  await expect(field('devices')).toHaveAttribute('data-wpe-multiselect', /.*/);
  await expect(form.locator('.wpe-source-block')).toHaveCSS('display', 'flex');
  await expect(form.locator('.wpe-code-actions button').filter({ hasText: 'Format' })).toHaveCount(1);
  await expect(field('audience')).toHaveValue('all');
  await expect(field('starts')).toHaveValue('');
  await expect(field('ends')).toHaveValue('');
  await expect(page.locator('.wpe-custom-code-legacy, [data-wpe-legacy-import], #wpe-sk-snippets')).toHaveCount(0);
  await expect(page.locator('[data-wpe-custom-code-list-panel]')).toBeHidden();
  await expect(form.locator('.wpe-ui-builder-workspace')).toHaveCount(1);
  await expect(form.locator('[data-wpe-builder-card="publishing"]')).toBeVisible();
  const wizard = form.getByRole('switch', { name: /Wizard mode/ });
  await wizard.check();
  await expect(form).toHaveClass(/is-wizard/);
  await wizard.uncheck();
  const openTargeting = async () => {
    const section = field('devices').locator('xpath=ancestor::details[1]');
    if (!(await section.evaluate(node => node.open))) await section.locator('summary').first().click();
  };
  const discard = page.getByRole('dialog', { name: 'Discard unsaved changes?' });
  const cancelDraft = form.getByRole('button', { name: 'Cancel', exact: true });
  const resetDialog = page.getByRole('dialog', { name: 'Reset draft?' });
  const confirmReset = async () => {
    await reset.click();
    await expect(resetDialog.getByRole('button', { name: 'Keep editing' })).toBeFocused();
    await resetDialog.getByRole('button', { name: 'Reset draft', exact: true }).click();
    await expect(field('name')).toBeFocused();
  };
  await expect(form.locator('[data-wpe-builder-card="preferences"]')).toBeVisible();
  const codePanel = field('source').locator('xpath=ancestor::details[1]');
  if (!(await codePanel.evaluate(node => node.open))) await codePanel.locator('summary').first().click();
  await expect(form.locator('canvas[aria-label="Code overview"]')).toBeVisible();
  const codePane = form.locator('.wpe-code-pane');
  await codePane.click();
  await page.keyboard.type('backg');
  await expect(form.getByRole('option', { name: 'background:', exact: true })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(field('source')).toHaveValue('background:');
  const suggestions = form.getByRole('switch', { name: 'Suggest while typing' });
  await suggestions.uncheck();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('wpessential.custom-code.suggest'))).toBe('0');
  await suggestions.check();
  await field('name').fill('Discard me');
  await cancelDraft.click();
  await expect(discard.getByRole('button', { name: 'Keep editing' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(field('name')).toHaveValue('Discard me');
  await add.evaluate(button => button.click());
  await discard.getByRole('button', { name: 'Keep editing' }).click();
  await expect(field('name')).toHaveValue('Discard me');
  await reset.click();
  await resetDialog.getByRole('button', { name: 'Keep editing' }).click();
  await expect(reset).toBeFocused();
  await expect(field('name')).toHaveValue('Discard me');
  await confirmReset();
  await expect(field('name')).toHaveValue('');
  await expect(field('priority')).toHaveValue('10');
  await expect(field('language')).toHaveValue('css');
  const title = 'Managed browser draft ' + testInfo.retry;
  await field('name').fill(title);
  await field('description').fill('Initial revision');
  await openTargeting();
  await expect(field('page-ids')).toBeHidden();
  await field('devices').selectOption(['mobile', 'tablet']);
  await field('display-scope').selectOption('public');
  await field('display-condition').selectOption('pages');
  await field('page-ids').fill('12, 0');
  await save.click();
  await expect(field('page-ids')).toBeFocused();
  expect(draft).toBeUndefined();
  await field('page-ids').fill('12, 34');
  const expectTargeting = async () => {
    await expect(field('devices')).toHaveValues(['tablet', 'mobile']);
    await expect(field('display-condition')).toHaveValue('pages');
    await expect(field('display-scope')).toHaveValue('public');
    await expect(field('page-ids')).toBeVisible();
    await expect(field('page-ids')).toHaveValue('12, 34');
  };
  await testInfo.attach('managed-create', { body: await form.screenshot(), contentType: 'image/png' });
  await save.click();
  await expect(form).toBeHidden();
  const row = page.locator('[data-wpe-custom-code-row]').filter({ hasText: title });
  await expect(row).toHaveCount(1);
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
    document.addEventListener('copy', () => { window.wpeTestCopy = document.activeElement.value; }, { once: true });
  });
  await row.locator('.wpe-copy').click();
  await expect.poll(() => page.evaluate(() => window.wpeTestCopy)).toBe('wpecc_browser1');
  const edit = async () => {
    await row.locator('[data-wpe-column="name"]').hover();
    await row.locator('[data-wpe-row-action="edit"]').click();
    await expect(form).toBeVisible();
    await openTargeting();
  };
  await edit();
  await expect(field('revision')).toHaveValue('1');
  const id = await field('id').inputValue();
  expect(id).toBeTruthy();
  await expectTargeting();
  await field('devices').selectOption(['desktop']);
  await field('display-condition').selectOption('front');
  await expect(field('page-ids')).toBeHidden();
  await field('name').fill('Uncommitted');
  await confirmReset();
  await expect(field('name')).toHaveValue(title);
  await expect(field('description')).toHaveValue('Initial revision');
  await expectTargeting();
  await field('description').fill('Second revision');
  await testInfo.attach('managed-edit', { body: await form.screenshot(), contentType: 'image/png' });
  await save.click();
  await expect(form).toBeHidden();
  await expect(row).toContainText('Second revision');
  await page.reload();
  await edit();
  await expect(field('id')).toHaveValue(id);
  await expect(field('revision')).toHaveValue('2');
  await expectTargeting();
  await expect(field('description')).toHaveValue('Second revision');
  await form.getByRole('button', { name: 'Revision history' }).click();
  const history = page.getByRole('dialog', { name: 'Revision history' });
  await expect(history).toContainText('Revision 2 · edit');
  await history.getByRole('button', { name: 'View revision 2' }).click();
  await expect(history.locator('.wpe-ui-builder-history__compare pre').first()).toContainText('Second revision');
  await expect(history.getByRole('button', { name: 'Restore as draft' })).toHaveCount(0);
  await history.getByRole('button', { name: 'View revision 1' }).click();
  await expect(history.locator('.wpe-ui-builder-history__old')).toContainText(['Initial revision']);
  await expect(history.locator('.wpe-ui-builder-history__new')).toContainText(['Second revision']);
  await history.getByRole('button', { name: 'Restore as draft' }).click();
  await page.getByRole('dialog', { name: 'Restore revision 1?' }).getByRole('button', { name: 'Cancel' }).click();
  expect(draft.revision_no).toBe(2);
  await history.getByRole('button', { name: 'Close', exact: true }).click();
  await form.getByRole('button', { name: 'Validate', exact: true }).click();
  await expect(field('validation')).toContainText('Validation passed');
  await form.getByRole('button', { name: 'Export PHP code' }).click();
  const php = page.getByRole('dialog', { name: 'Export PHP code' });
  await expect(php).toContainText('wp_head');
  await expect(php.getByRole('button', { name: 'Send via email' })).toBeVisible();
  await php.getByRole('button', { name: 'Close', exact: true }).click();
  await form.getByRole('button', { name: 'Export JSON' }).click();
  const exported = page.getByRole('dialog', { name: 'Custom Code export' });
  await expect(exported.getByRole('link', { name: 'Download JSON' })).toHaveAttribute('download', 'custom-code-browser1.json');
  await exported.getByRole('button', { name: 'Send via email' }).click();
  await exported.getByLabel('Recipient email').fill('test@example.com');
  await exported.getByRole('button', { name: 'Send email' }).click();
  await page.getByRole('dialog', { name: 'Email saved code?' }).getByRole('button', { name: 'Cancel' }).click();
  await exported.getByRole('button', { name: 'Close', exact: true }).click();
  await form.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(add).toBeFocused();

  await edit();
  await form.getByRole('button', { name: 'Revision history' }).click();
  await history.getByRole('button', { name: 'View revision 1' }).click();
  await history.getByRole('button', { name: 'Restore as draft' }).click();
  await page.getByRole('dialog', { name: 'Restore revision 1?' }).getByRole('button', { name: 'Restore draft' }).click();
  await expect(form).toBeHidden();
  await expect(row).toContainText('Initial revision');
  expect(draft.revision_no).toBe(3);
  expect(draft.status).toBe('draft');

  draft.breakpoint_ids = ['mobile', 'wide-screen', 'wide-screen'];
  await edit();
  await expect(field('devices')).toHaveValues(['mobile']);
  await field('devices').selectOption(['tablet']);
  await confirmReset();
  await expect(field('devices')).toHaveValues(['mobile']);
  await expect(field('devices').locator('option[value="wide-screen"]')).toHaveCount(0);
  await form.getByRole('button', { name: 'Cancel', exact: true }).click();
  await add.click();
  await openTargeting();
  await expect(field('devices').locator('option[value="wide-screen"]')).toHaveCount(0);
  await expect(field('devices')).toHaveValues([]);
  await field('devices').selectOption(['desktop']);
  await row.locator('[data-wpe-row-action="edit"]').evaluate(button => button.click());
  await discard.getByRole('button', { name: 'Keep editing' }).click();
  await expect(field('devices')).toHaveValues(['desktop']);
  await cancelDraft.click();
  await discard.getByRole('button', { name: 'Discard changes' }).click();
  await expect(form).toBeHidden();
  await expect(add).toBeFocused();
  await row.locator('[data-wpe-column="name"]').hover();
  await row.locator('[data-wpe-row-action="publish"]').click();
  await page.getByRole('dialog', { name: 'Activate this snippet?' }).getByRole('button', { name: 'Activate', exact: true }).click();
  await expect(row.locator('[data-wpe-row-action="disable"]')).toHaveCount(1);
  await row.locator('[data-wpe-column="name"]').hover();
  await row.locator('[data-wpe-row-action="disable"]').click();
  await expect(row.locator('[data-wpe-row-action="edit"]')).toHaveCount(1);
  await expect(row.locator('[data-wpe-row-action="publish"]')).toHaveCount(1);
  expect(draft.status).toBe('inactive');
  await edit();
  const protection = form.locator('[data-wpe-builder-card="publishing"] #wpessential-custom-code-locked');
  await expect(protection).toHaveValue('');
  await protection.selectOption('locked');
  await expect(form.getByRole('button', { name: 'Move to Trash' })).toBeDisabled();
  await protection.selectOption('');
  await expect(form.getByRole('button', { name: 'Move to Trash' })).toBeEnabled();
  await protection.selectOption('locked');
  const beforeLock = draft.revision_no;
  await form.getByRole('button', { name: 'Save inactive', exact: true }).click();
  await expect(form).toBeHidden();
  expect(draft.revision_no).toBe(beforeLock + 1);
  expect(draft.is_locked).toBe(true);
  await expect(row.locator('[data-wpe-row-action="unlock"]')).toHaveCount(1);
  await row.locator('[data-wpe-column="name"]').hover();
  await row.locator('[data-wpe-row-action="unlock"]').click();
  await edit();
  await form.getByRole('button', { name: 'Move to Trash' }).click();
  const trashDialog = page.getByRole('dialog', { name: /Move this managed snippet/ });
  await trashDialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(form).toBeVisible();
  await form.getByRole('button', { name: 'Move to Trash' }).click();
  await trashDialog.getByRole('button', { name: 'Move to Trash' }).click();
  await expect(form).toBeHidden();
  expect(draft.status).toBe('trash');
});

test('configuration alone renders another builder and round-trips typed fields', async ({ page }) => {
  test.setTimeout(120000);
  await page.addInitScript(() => {
    window.addEventListener('wpessential:builder-controls', ({ detail }) => {
      const adapter = { read: input => input.value, write: (input, value) => { input.value = String(value); } };
      window.registryChecks = [
        detail.version, detail.register('example:book', adapter),
        detail.register('example:book', adapter), detail.register('number', adapter),
      ];
    }, { once: true });
  });
  await visitCpts(page, 'wpessential-cpt&wpe-builder-example=1');
  const root = page.locator('[data-wpe-configured-builder]');
  await expect(root).toHaveAttribute('data-wpe-mounted', '1');
  expect(await page.evaluate(() => window.registryChecks)).toEqual([1, true, false, false]);
  const list = root.locator('[data-wpe-list]');
  const editor = root.locator('[data-wpe-editor]');
  const name = editor.locator('#wpessential-example-books-field-name');
  const featured = editor.locator('#wpessential-example-books-field-featured');
  const save = async () => {
    await Promise.all([
      page.waitForEvent('domcontentloaded', { timeout: 15000 }),
      editor.locator('button[type="submit"]').click(),
    ]);
    await expect(root).toHaveAttribute('data-wpe-mounted', '1');
  };
  await list.locator('[data-wpe-managed-add]').click();
  await expect(editor.locator('[data-wpe-builder-workspace]')).toBeVisible();
  await expect(name).toHaveAttribute('required', /.*/);
  await name.fill('Temporary title');
  const cancel = editor.locator('[data-wpe-return]');
  const canSwap = () => page.evaluate(() => document.dispatchEvent(new Event('wpe:before-screen-replace', { cancelable: true })));
  expect(await canSwap()).toBe(false);
  await cancel.click();
  await page.getByRole('button', {name: 'Keep editing'}).click();
  await expect(name).toHaveValue('Temporary title');
  await expect(cancel).toBeFocused();
  await cancel.click();
  await page.getByRole('button', {name: 'Discard changes'}).click();
  await expect(list).toBeVisible();
  expect(await canSwap()).toBe(true);
  await list.locator('[data-wpe-managed-add]').click();
  await expect(name).toHaveValue('');
  await name.fill('A book');
  await editor.locator('#wpessential-example-books-field-pages').fill('42');
  const formats = editor.locator('#wpessential-example-books-field-formats');
  await expect(formats.locator('xpath=ancestor::*[contains(@class,"wpe-ui-field")][1]')).toHaveAttribute('hidden', /.*/);
  await featured.evaluate(input => input.click());
  await formats.selectOption(['print', 'audio'], { force: true });
  await save();
  const row = list.locator('[data-wpe-configured-row="book"]');
  await expect(row).toContainText('A book');
  await expect(row).toContainText('42');
  const search = list.getByRole('searchbox', { name: 'Search Books' }).first();
  await search.fill('Edit');
  await search.press('Enter');
  await expect(row).toBeHidden();
  await search.fill('');
  await search.press('Enter');
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Edit' }).click();
  await expect(name).toHaveValue('A book');
  await expect(featured).toBeChecked();
  await expect(formats).toHaveValues(['print', 'audio']);
  await expect(editor.locator('#wpessential-example-books-revision')).toHaveValue('1');
  await name.fill('Updated book');
  await save();
  await expect(row).toContainText('Updated book');
  await row.getByRole('button', { name: 'Edit' }).click();
  await expect(editor.locator('#wpessential-example-books-revision')).toHaveValue('2');
  await editor.locator('[data-wpe-return]').click();
  await list.locator('[data-wpe-managed-add]').click();
  await expect(name).toHaveValue('');
  await expect(featured).not.toBeChecked();
  await cancel.click();
  await visitCpts(page, 'wpessential-cpt&wpe-builder-example=1&wpe-read-only=1');
  await expect(row).toContainText('Updated book');
  await expect(list.locator('[data-wpe-managed-add]')).toHaveCount(0);
  const visiblePayload = await root.evaluate(el => JSON.parse(el.dataset.wpeConfiguredBuilder).records[0].payload);
  expect(Object.keys(visiblePayload).sort()).toEqual(['name', 'pages']);
  await expect(row.getByRole('button', {name: 'Edit'})).toHaveCount(0);
  await visitCpts(page, 'wpessential-cpt&wpe-builder-example=1&wpe-locked-record=1');
  await expect(row).toContainText('Updated book');
  await expect(list.locator('[data-wpe-managed-add]')).toBeVisible();
  await expect(row.getByRole('button', {name: 'Edit'})).toHaveCount(0);
});

test('CPT editor attaches notes to editor support without adding an invalid feature', async ({page})=>{
  await visitCpts(page);
  await page.getByRole('textbox',{name:'Plural name',exact:true}).fill('Notes Guides');
  await page.getByLabel('Post type key').fill('notes_guide');
  for(const selector of ['[data-wpessential-cpt-support="editor"]','[data-wpessential-cpt-editor-notes]']){
    await page.locator(selector).evaluate(input=>{if(!input.checked)input.click();});
  }
  await page.getByRole('button',{name:'Validate',exact:true}).click();
  const args=page.locator('[data-wpessential-cpt-effective-args]');
  await expect(args).toContainText('"notes": true');
  expect(JSON.parse(await args.textContent()).supports.editor.notes).toBe(true);
  // Read the real WordPress response before the editor follows its success redirect.
  let saved;
  await page.route('**/wp-admin/admin-ajax.php', async route => {
    const form = new URLSearchParams(route.request().postData() ?? '');
    if (form.get('type') !== 'cpt.save') return route.continue();
    const response = await route.fetch();
    saved = await response.json();
    await route.fulfill({response});
  });
  await page.locator('#wpessential-cpt-save').click();
  await page.waitForURL(/page=wpessential-post-types/);
  expect(saved.success).toBe(true);
  expect(saved.data.definition.payload.support_arguments.editor_notes).toBe(true);
  expect(saved.data.definition.payload.supports).not.toContain('editor_notes');
  await visitCpts(page, 'wpessential-cpt&definition=' + encodeURIComponent(saved.data.definition.id));
  await expect(page.locator('#wpessential-cpt-key')).toHaveValue('notes_guide');
  await expect(page.locator('[data-wpessential-cpt-editor-notes]')).toBeChecked();
  await page.reload();
  await expect(page.locator('[data-wpessential-cpt-editor-notes]')).toBeChecked();
});
