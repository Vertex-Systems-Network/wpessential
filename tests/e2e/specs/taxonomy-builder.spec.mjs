import fs from 'node:fs/promises';
import { compareBuilderStates, compareHistoricalBuilder } from './support/builder-visual.mjs';
import path from 'node:path';
import process from 'node:process';

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { captureTaxonomySave, showTaxonomiesInList } from './support/taxonomy-list.mjs';
import { runCLI } from '@wp-playground/cli';
import { signedInAccountStep } from './support/account-state.mjs';
import { clickRowAction } from './support/row-actions.mjs';
import { openTaxonomySection } from './support/taxonomy-editor.mjs';

const pluginDirectory = process.env.WPE_E2E_PLUGIN_DIR;

if (!pluginDirectory) {
  throw new Error('WPE_E2E_PLUGIN_DIR must point to the unpacked WPEssential distributable.');
}

let playground;

// The editor (Add/Edit) and the list are separate pages.
async function visitTaxonomies(page, slug = 'wpessential-taxonomy') {
  const response = await page.goto(
    `${playground.serverUrl}/wp-admin/admin.php?page=${slug}`,
    { waitUntil: 'domcontentloaded' },
  );

  expect(response, 'Taxonomy Builder navigation should return a response.').not.toBeNull();
  expect(response?.ok(), 'Taxonomy Builder should return a successful HTTP response.').toBe(true);

  const root = page.locator('#wpessential-taxonomy-root');
  await expect(root).toBeVisible();
  return root;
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

async function chooseObjectTypes(page, values) {
  const select = page.getByLabel('Linked post types');
  const dropdown = select.locator('xpath=..');
  const selectedValues = await select.evaluate(node => Array.from(node.selectedOptions, option => option.value));
  const changes = [
    ...selectedValues.filter(value => !values.includes(value)),
    ...values.filter(value => !selectedValues.includes(value)),
  ];
  if (changes.length) await dropdown.locator('.wpe-dd__button').click();
  for (const value of changes) {
    const search = dropdown.locator('.wpe-dd__search');
    if (await search.count()) await search.fill(value);
    await dropdown.locator(`.wpe-dd__option[data-value="${value}"]`).click();
  }
  if (changes.length) await dropdown.locator('.wpe-dd__button').click();
  await expect.poll(() => select.evaluate(node => Array.from(node.selectedOptions, option => option.value).sort())).toEqual([...values].sort());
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

test('packaged Taxonomy list Show Default switch hides and restores registered WordPress rows', async ({ page }) => {
  await visitTaxonomies(page, 'wpessential-taxonomies');
  await expect(page.locator('.wpe-ui-check-brand').getByText('WPEssential')).toBeVisible();
  const showDefault = page.getByRole('switch', { name: 'All' });
  await expect(page.locator('.wpe-ui-tablenav__bulk select')).toHaveCount(2);
  await expect(page.locator('.wpe-ui-tablenav__bulk select').first()).toBeEnabled();
  await expect(page.locator('.wpe-ui-tablenav__bulk button').first()).toBeEnabled();
  const registeredRows = page.locator('[data-wpe-existing]:visible');
  await expect(showDefault).toBeChecked();
  const defaultCount = await page.locator('[data-wpe-existing]').count();
  expect(defaultCount).toBeGreaterThan(0);
  await expect(registeredRows).toHaveCount(defaultCount);
  await showDefault.uncheck();
  await expect(registeredRows).toHaveCount(0);
  // The next context shares the WordPress user but has fresh tab storage.
  const restored = page.waitForResponse(response => {
    const data = new URLSearchParams(response.request().postData() ?? '');
    return data.get('action') === 'wpessential_listing_settings'
      && data.get('table') === 'wpessential-taxonomy-table'
      && JSON.parse(data.get('settings') ?? '{}')?.showDefaults === true;
  });
  await showDefault.check();
  await expect(registeredRows).toHaveCount(defaultCount);
  expect((await (await restored).json()).success).toBe(true);
  await page.reload();
  await expect(page.locator('#wpessential-taxonomy-root')).toHaveAttribute('data-wpessential-enhanced', 'ready');
  await expect(showDefault).toBeChecked();
  await expect(registeredRows).toHaveCount(defaultCount);
});

test('packaged Taxonomy Builder renders searchable multi-select object type linking and progressively enhances', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => {
    pageErrors.push(error.message);
  });

  await page.setViewportSize({ width: 1920, height: 1080 });
  const root = await visitTaxonomies(page);
  await expectFullBuilderWidth(root, '.wpe-ui-builder__editor');
  await page.setViewportSize({ width: 760, height: 900 });
  await expectFullBuilderWidth(root, '.wpe-ui-builder__editor');
  await page.setViewportSize({ width: 1920, height: 1080 });
  await expectFullBuilderWidth(root, '.wpe-ui-builder__editor');

  await expect(page.getByRole('heading', { name: 'Taxonomies', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Add taxonomy', level: 2 })).toBeVisible();
  await expect(page.locator('#wpessential-taxonomy-form .wpe-ui-panel__head')).toHaveCount(1);
  await expect(page.locator('#wpessential-taxonomy-form .wpessential-cpt-grid.wpe-ui-field-grid')).toHaveCount(1);
  await openTaxonomySection(page, { section: 'Visibility' });
  await expect(page.locator('#wpessential-taxonomy-form .wpessential-cpt-options--behavior')).toBeVisible();
  await expect(page.locator('#wpessential-taxonomy-form .wpessential-cpt-behavior-row')).toHaveCount(4);
  await expect(page.getByLabel('Taxonomy key')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Plural name', exact: true })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Singular name', exact: true })).toBeVisible();
  const linkedTypes = page.getByLabel('Linked post types');
  await expect(linkedTypes).toHaveAttribute('multiple', '');
  await expect(linkedTypes).toHaveAttribute('data-wpe-multiselect', '');
  await expect(linkedTypes.locator('option[value="post"]')).toHaveCount(1);
  await expect(page.locator('#wpessential-taxonomy-description')).toHaveJSProperty('tagName', 'TEXTAREA');
  await expect(page.locator('#wpessential-taxonomy-key').evaluate(node => node.compareDocumentPosition(document.querySelector('#wpessential-taxonomy-object-types')) & Node.DOCUMENT_POSITION_FOLLOWING)).resolves.toBeTruthy();
  await expect(page.getByLabel('Additional/external post type keys')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Validate' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Activate Taxonomy', exact: true })).toBeVisible();
  await expect(page.locator('#wpessential-taxonomy-status')).toHaveValue('published');
  await expect(page.getByRole('link', { name: /All taxonomies/ })).toBeVisible();
  await expect(page.locator('#wpessential-taxonomy-diagnostics')).toBeHidden();

  await expect(root).toHaveAttribute('data-wpessential-surface', 'taxonomies');
  await expect(root).toHaveAttribute('data-wpessential-enhanced', 'ready');
  const metaBoxDescription = await page.locator('#wpessential-taxonomy-form [data-wpessential-taxonomy-runtime-provider="meta_box"]').evaluate((control) =>
    (control.getAttribute('aria-describedby') || '').split(/\s+/).map((id) => document.getElementById(id)?.textContent || '').join(' '),
  );
  expect(metaBoxDescription).toContain('term editing meta box');

  await expect.poll(() => linkedTypes.evaluate(node => Array.from(node.selectedOptions, option => option.value).sort())).toEqual(['post']);
  const dropdown = linkedTypes.locator('xpath=..');
  await dropdown.locator('.wpe-dd__button').click();
  await dropdown.locator('.wpe-dd__search').fill('page');
  await expect(dropdown.locator('.wpe-dd__option[data-value="page"]')).toBeVisible();
  await expect(dropdown.locator('.wpe-dd__option[data-value="post"]')).toBeHidden();
  await dropdown.locator('.wpe-dd__option[data-value="page"]').click();
  await expect.poll(() => linkedTypes.evaluate(node => Array.from(node.selectedOptions, option => option.value).sort())).toEqual(['page', 'post']);
  await expect(dropdown.locator('.wpe-dd__chip')).toHaveCount(2);

  const listRoot = await visitTaxonomies(page, 'wpessential-taxonomies');
  await expectFullBuilderWidth(listRoot, '.wpe-ui-builder__list');
  await expect(page.locator('#wpessential-taxonomy-table')).toBeVisible();
  await expect(page.locator('thead').getByRole('columnheader', { name: 'Name' })).toBeVisible();
  await expect(page.locator('thead').getByRole('columnheader', { name: 'Post Types' })).toBeVisible();
  await expect(page.locator('thead').getByRole('columnheader', { name: 'Status' })).toBeVisible();
  await expect(page.locator('#wpessential-taxonomy-table tbody tr[data-wpessential-taxonomy-row]:not([data-wpe-existing])')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Add New', exact: true })).toBeVisible();
  expect(pageErrors, `Unexpected Taxonomy Builder browser errors: ${pageErrors.join(' | ')}`).toEqual([]);
});

test('packaged Taxonomy preflight blocks reserved keys, renders diagnostics, and preserves external associations', async ({ page }) => {
  await visitTaxonomies(page);

  const linkedTypes = page.getByLabel('Linked post types');
  const externalTypes = page.getByLabel('Additional/external post type keys');
  const diagnostics = page.locator('#wpessential-taxonomy-diagnostics');

  await page.getByLabel('Taxonomy key').fill('category');
  await page.getByRole('textbox', { name: 'Plural name', exact: true }).fill('Categories');
  await page.getByRole('textbox', { name: 'Singular name', exact: true }).fill('Category');
  await chooseObjectTypes(page, ['post']);
  await externalTypes.fill('external_book');
  await expect.poll(() => linkedTypes.evaluate(node => Array.from(node.selectedOptions, option => option.value).sort())).toEqual(['post']);

  await page.getByRole('button', { name: 'Validate' }).click();

  const validation = page.locator('#wpessential-taxonomy-validation');
  await expect(validation).toBeVisible();
  await expect(validation).toContainText(/Validation blocked by \d+ issue/);
  await expect(validation).toContainText('reserved by WordPress');
  await expect(validation).toBeFocused();
  await validation.getByRole('button', { name: 'Dismiss validation report' }).click();
  await expect(validation).toBeHidden();
  await expect(page.getByRole('button', { name: 'Validate' })).toBeFocused();
  await expect(diagnostics).toBeHidden();

  await page.getByLabel('Taxonomy key').fill('library_genre');
  await page.getByRole('textbox', { name: 'Plural name', exact: true }).fill('Genres');
  await page.getByRole('textbox', { name: 'Singular name', exact: true }).fill('Genre');
  await page.getByRole('textbox', { name: 'Description', exact: true }).fill('Genres used to classify library items.');
  await chooseObjectTypes(page, ['post']);
  await externalTypes.fill('external_book');
  await page.getByRole('button', { name: 'Validate' }).click();

  await expect(diagnostics).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Diagnostics preview', level: 3 })).toBeVisible();
  await expect(diagnostics.locator('[data-wpessential-taxonomy-diagnostic="runtime"]')).toHaveText('Not registered');
  await expect(diagnostics.locator('[data-wpessential-taxonomy-diagnostic="rest-route"]')).toHaveText('/wp/v2/library_genre');
  await expect(diagnostics.locator('[data-wpessential-taxonomy-diagnostic="rewrite-path"]')).toHaveText('/library_genre/{term-slug}/');
  await expect(diagnostics.locator('[data-wpessential-taxonomy-diagnostic="providers"]')).toHaveText('WordPress defaults');
  await expect(diagnostics.locator('[data-wpessential-taxonomy-diagnostic="dependency-count"]')).toHaveText('2');
  await expect(diagnostics.locator('[data-wpessential-taxonomy-association-state="healthy"]')).toContainText('post: healthy');
  await expect(diagnostics.locator('[data-wpessential-taxonomy-association-state="missing"]')).toContainText('external_book: missing');
  await expect(diagnostics.locator('[data-wpessential-taxonomy-dependency-usage]')).toContainText('"object_types"');
  await expect(diagnostics.locator('[data-wpessential-taxonomy-effective-args]')).toContainText('"show_in_rest": true');
  await expect(diagnostics.locator('[data-wpessential-taxonomy-overrides]')).toContainText('"public": true');

  const saved = captureTaxonomySave(page);
  await page.getByRole('button', { name: /^(Save taxonomy|Activate Taxonomy)$/ }).click();

  await page.waitForURL(/page=wpessential-taxonomies(?:&|$)/);

  await showTaxonomiesInList(page, playground.serverUrl, [await saved]);
  const row = page.locator('[data-wpessential-taxonomy-row]').filter({ has: page.locator('[data-wpe-column="key"]', { hasText: 'library_genre' }) });
  await expect(row).toBeVisible();
  await expect(row.locator('[data-wpe-column="name"]')).toContainText('Genres');
  await expect(row.locator('[data-wpe-column="types"]')).toContainText(/Posts.*external_book/);
  await expect(row.locator('[data-wpe-column="terms"]')).toHaveText('0');
  await expect(row.locator('[data-wpe-column="revision"]')).toHaveText('1');
  await expect(row.locator('[data-wpe-column="status"]')).toContainText('Active');
  await row.locator('[data-wpe-column="name"]').hover();
  await expect(row.getByRole('button', { name: 'Edit' })).toBeVisible();
  await expect(row.getByRole('button', { name: 'Deactivate' })).toBeVisible();

  await clickRowAction(row, 'Edit');
  await page.waitForURL(/page=wpessential-taxonomy&definition=/);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await expectFullBuilderWidth(page.locator('#wpessential-taxonomy-root'), '.wpe-ui-builder__editor');
  await expect.poll(() => linkedTypes.evaluate(node => Array.from(node.selectedOptions, option => option.value).sort())).toEqual(['post']);
  await expect(externalTypes).toHaveValue('external_book');
  await expect(page.locator('#wpessential-taxonomy-description')).toHaveValue('Genres used to classify library items.');
});

test('packaged Taxonomy Builder diagnostics have zero axe violations', async ({ page }) => {
  await visitTaxonomies(page);

  await page.getByLabel('Taxonomy key').fill('accessibility_genre');
  await page.getByRole('textbox', { name: 'Plural name', exact: true }).fill('Accessibility Genres');
  await page.getByRole('textbox', { name: 'Singular name', exact: true }).fill('Accessibility Genre');
  await page.getByRole('button', { name: 'Validate' }).click();
  await expect(page.locator('#wpessential-taxonomy-diagnostics')).toBeVisible();

  const results = await new AxeBuilder({ page })
    .include('#wpessential-taxonomy-root')
    .analyze();

  const evidenceDirectory = path.resolve(process.cwd(), 'test-results');
  await fs.mkdir(evidenceDirectory, { recursive: true });
  await fs.writeFile(
    path.join(evidenceDirectory, 'axe-taxonomy-builder.json'),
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
    `Axe violations in WPE-owned Taxonomy Builder:\n${JSON.stringify(summary, null, 2)}`,
  ).toEqual([]);
});

test('Taxonomy workspace uses collapsed sections beside the sticky editor settings rail', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await visitTaxonomies(page);
  const form = page.locator('#wpessential-taxonomy-form');
  const sidebar = form.getByRole('complementary', { name: 'Editor settings' });
  const sections = form.locator('.wpe-ui-builder-workspace__option-panels');
  const optionGrid = form.locator('.wpe-ui-builder-workspace__options');
  const sectionNavigation = optionGrid.locator('.wpe-ui-builder-workspace__navigation');
  await expect(form.locator('.wpe-ui-builder-workspace__main > [data-wpe-builder-basics]')).toBeVisible();
  await expect(form.locator('.wpe-ui-builder-workspace__other-options')).not.toContainText('Other options');
  await expect(form.locator('.wpe-ui-builder-workspace__rail')).toHaveCSS('position', 'sticky');
  await expect(sectionNavigation).toBeHidden();
  await expect(sidebar.locator('.wpe-ui-builder-workspace__navigation')).toHaveCount(0);
  await expect(optionGrid.locator('.wpe-ui-builder-workspace__option-panels')).toBeVisible();
  await expect(sidebar.getByLabel('Status')).toBeVisible();
  const publishing = sidebar.getByRole('region', { name: 'Publishing', exact: true });
  const preferences = sidebar.getByRole('region', { name: 'Editor preferences' });
  const activity = sidebar.getByRole('region', { name: 'Revision & activity' });
  const tools = sidebar.getByRole('region', { name: 'Export & tools' });
  await expect(publishing.getByLabel('Status')).toBeVisible();
  await expect(publishing.getByRole('button', { name: /^(Save taxonomy|Activate Taxonomy)$/, exact: true })).toBeVisible();
  await expect(publishing.getByRole('button', { name: 'Validate', exact: true })).toBeVisible();
  const protection = publishing.getByLabel('Protection');
  await expect(protection).toBeVisible();
  await expect(protection).toHaveValue('');
  await expect(publishing).toContainText('Locked entries cannot be deleted or moved to the Trash');
  await expect(preferences.getByRole('radio', { name: 'Essential', exact: true })).toBeChecked();
  const wizardToggle = form.locator('.wpe-ui-panel__head').getByRole('switch', { name: 'Wizard mode' });
  await expect(wizardToggle).toBeVisible();
  await expect(activity.getByText('Revisions: not saved yet', { exact: true })).toBeVisible();
  await expect(activity.getByRole('button', { name: 'Revision history' })).toBeDisabled();
  await expect(tools.getByRole('button', { name: 'Export PHP code' })).toBeDisabled();
  await expect(tools.getByRole('button', { name: 'Export JSON' })).toBeDisabled();
  await expect(publishing.getByRole('button', { name: 'Reset to Default' })).toBeVisible();
  expect(await sidebar.locator('[data-wpe-builder-card]').evaluateAll(cards => cards.map(card => card.dataset.wpeBuilderCard))).toEqual(['preferences', 'publishing', 'activity', 'tools']);
  expect(await publishing.locator('.wpe-ui-builder__actions button:visible').evaluateAll(buttons => buttons.map(button => button.id || button.textContent.trim()))).toEqual(['wpessential-taxonomy-save', 'Reset to Default', 'wpessential-taxonomy-validate']);
  await expect(form.locator('.wpe-ui-builder-workspace__rail')).toHaveCSS('overflow', 'visible');
  await expect(sidebar.getByRole('radio', { name: 'Essential', exact: true })).toBeChecked();
  await sidebar.getByRole('button', { name: 'About Essential' }).hover();
  await expect(sidebar.getByRole('tooltip').filter({ hasText: 'What most sites need' })).toBeVisible();
  await protection.selectOption('locked');
  await expect(protection).toHaveValue('locked');
  await expect(sidebar.getByText('Revisions: not saved yet', { exact: true })).toBeVisible();
  await expect(sidebar.getByLabel('Protection')).toBeVisible();
  await expect(sidebar.getByRole('button', { name: /^(Save taxonomy|Activate Taxonomy)$/ })).toBeVisible();
  await expect(form.locator('label[for="wpessential-taxonomy-key"] .wpe-ui-required-mark')).toHaveCount(1);
  const behavior = sections.locator('> details').filter({ has: page.getByText('Visibility', { exact: true }) });
  await expect(form.locator('#wpessential-taxonomy-labels')).toHaveJSProperty('tagName', 'FIELDSET');
  await expect(form.locator('#wpessential-taxonomy-tier-advanced')).toHaveJSProperty('tagName', 'FIELDSET');
  await expect(form.locator('#wpessential-taxonomy-tier-expert')).toHaveJSProperty('tagName', 'FIELDSET');
  await expect.poll(async () => Math.abs((await behavior.boundingBox()).width - (await sections.boundingBox()).width)).toBeLessThanOrEqual(2);
  await expect(behavior.getByRole('heading', { name: 'Visibility', level: 3 })).toBeVisible();
  await expect(behavior.locator('.wpe-ui-badge')).toHaveText('5');
  await expect(behavior).not.toHaveAttribute('open', '');
  await behavior.locator('> summary').click();
  await expect(page.getByLabel('Linked post types')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Plural name', exact: true })).toBeVisible();
  await openTaxonomySection(page, { section: 'Labels' });
  const labelField = form.locator('[data-wpessential-taxonomy-label-row="name"]');
  await expect(labelField).toHaveClass(/wpe-ui-field/);
  await expect(labelField.locator('input')).toHaveClass(/wpe-ui-input/);
  await expect(labelField.getByRole('button')).toHaveCount(0);
  await expect(form.getByRole('button', { name: 'Regenerate missing labels' })).toBeVisible();
  await sidebar.getByRole('radio', { name: 'Advanced', exact: true }).click();
  await sidebar.getByRole('radio', { name: 'Expert', exact: true }).click();
  const expert = form.locator('#wpessential-taxonomy-tier-expert');
  const expertDisclosure = expert.locator('..');
  if ((await expertDisclosure.getAttribute('open')) === null) {
    await openTaxonomySection(page, { section: 'Expert controls' });
  }
  await expect(expert).toBeVisible();
  await openTaxonomySection(page, { section: 'REST API' });
  await expect(page.getByLabel('Controller Class', { exact: true })).toBeVisible();
  await sidebar.getByRole('radio', { name: 'Essential', exact: true }).click();
  await expect(expert).toBeHidden();
  await page.setViewportSize({ width: 760, height: 900 });
  await expect(form.locator('.wpe-ui-builder-workspace__rail')).toHaveCSS('position', 'static');
  await expectFullBuilderWidth(page.locator('#wpessential-taxonomy-root'), '.wpe-ui-builder__editor');
});

test('Taxonomy Wizard matches CPT navigation and places its mode switch in the editor header', async ({ page }) => {
  await visitTaxonomies(page);
  const form = page.locator('#wpessential-taxonomy-form');
  const header = form.locator('.wpe-ui-panel__head');
  const toggle = header.getByRole('switch', { name: 'Wizard mode', exact: true });
  await expect(toggle).toBeVisible();
  await expect(header.locator('.wpe-ui-cpt-wizard-control')).toHaveCSS('justify-self', 'end');
  const headingBox = await header.getByRole('heading', { name: 'Add taxonomy' }).boundingBox();
  const toggleBox = await header.locator('.wpe-ui-cpt-wizard-control').boundingBox();
  expect(toggleBox.x).toBeGreaterThan(headingBox.x + headingBox.width);

  await toggle.check();
  const layout = form.locator('.wpe-ui-cpt-wizard-layout');
  const wizard = form.locator('.wpe-ui-wizard');
  const navigation = form.locator('.wpe-ui-builder-workspace__navigation');
  const stage = form.locator('.wpe-ui-cpt-wizard-stage');
  await expect(layout).toBeVisible();
  await expect(wizard).toContainText('Step 1 of');
  await expect(wizard.locator('.wpe-ui-wizard__title')).toHaveText('Basics');
  await expect(navigation.getByRole('list', { name: 'Wizard steps' })).toBeVisible();
  await expect(wizard.locator('button.wpe-ui-wizard__step')).toHaveCount(0);
  await expect(layout.locator('> .wpe-ui-wizard__nav')).toBeVisible();
  expect((await navigation.boundingBox()).x).toBeLessThan((await stage.boundingBox()).x);
  await layout.locator('> .wpe-ui-wizard__nav').getByRole('button', { name: 'Next' }).click();
  await expect(navigation.locator('.wpe-ui-wizard__steps [data-state="done"] .wpe-ui-wizard__dot')).toHaveText('✓');
  await expect(wizard.locator('.wpe-ui-wizard__title')).not.toHaveText('Basics');
  await toggle.uncheck();
  await expect(layout).toHaveCount(0);
});

test('taxonomy shared controls restore their appearance after interaction', async ({ page }, testInfo) => {
  await compareBuilderStates(page, testInfo, 'taxonomy', () => visitTaxonomies(page, 'wpessential-taxonomies'), () => visitTaxonomies(page));
});

test('taxonomy shared controls match the pinned builder frontend', async ({ page }, testInfo) => {
  await compareHistoricalBuilder(page, testInfo, 'taxonomy', () => visitTaxonomies(page, 'wpessential-taxonomies'), () => visitTaxonomies(page));
});
