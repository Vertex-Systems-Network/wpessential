import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { captureTaxonomySave, reopenTaxonomyFromList } from './support/taxonomy-list.mjs';
import { runCLI } from '@wp-playground/cli';
import { signedInAccountStep } from './support/account-state.mjs';

const pluginDirectory = process.env.WPE_E2E_PLUGIN_DIR;

if (!pluginDirectory) {
  throw new Error('WPE_E2E_PLUGIN_DIR must point to the unpacked WPEssential distributable.');
}

let playground;

async function visitTaxonomies(page) {
  const response = await page.goto(
    `${playground.serverUrl}/wp-admin/admin.php?page=wpessential-taxonomy`,
    { waitUntil: 'domcontentloaded' },
  );

  expect(response, 'Taxonomy Builder navigation should return a response.').not.toBeNull();
  expect(response?.ok(), 'Taxonomy Builder should return a successful HTTP response.').toBe(true);
  await expect(page.locator('#wpessential-taxonomy-root')).toHaveAttribute(
    'data-wpessential-enhanced',
    'ready',
  );
}

async function effectiveArgs(page) {
  const source = page.locator('[data-wpessential-taxonomy-effective-args]');
  await expect(source).toBeVisible();
  const value = await source.textContent();
  expect(value).not.toBeNull();
  return JSON.parse(value ?? '{}');
}

function labelRow(page, key) {
  return page.locator(`[data-wpessential-taxonomy-label-row="${key}"]`);
}

function labelInput(page, key) {
  return page.locator(`[data-wpessential-taxonomy-label-field="${key}"]`);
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

test('Taxonomy uses the shared Labels controls, generation and reset without changing saved overrides', async ({ page }) => {
  await visitTaxonomies(page);
  const form = page.locator('#wpessential-taxonomy-form');
  await expect(form).toHaveAttribute('data-wpe-labels-bound', '1');
  const toggle = page.getByRole('switch', { name: 'Wizard mode' });
  if (await toggle.isChecked()) await toggle.uncheck();
  await page.getByRole('radio', { name: 'Expert', exact: true }).click();
  const section = form.locator('details').filter({ has: page.locator('summary').getByText('Labels', { exact: true }) });
  const summary = section.locator('> summary');
  const regenerate = section.getByRole('button', { name: 'Regenerate missing labels' });
  const reset = section.getByRole('button', { name: 'Reset all Labels options to their defaults' });
  await expect(regenerate).toBeHidden();
  await summary.click();
  await expect(regenerate).toBeVisible();
  await expect(reset).toBeVisible();
  await expect(section.locator('[data-wpe-label-key]')).toHaveCount(30);
  await expect(section.locator('[data-wpessential-taxonomy-label-reset]')).toHaveCount(0);
  const automatic = section.getByRole('combobox', { name: 'Generate missing labels automatically' });
  await expect(automatic).toHaveValue('');
  await form.locator('#wpessential-taxonomy-name').fill('Genres');
  await form.locator('#wpessential-taxonomy-singular').fill('Genre');
  await page.getByLabel('Taxonomy key').fill('authoring_genre');
  const menuName = labelInput(page, 'menu_name');
  await expect(menuName).toHaveValue('Genres');
  await expect(page.locator('#wpessential-taxonomy-label-menu-name-label-state')).toHaveText('Generated');
  await menuName.fill('Library Genres');
  await labelInput(page, 'not_found').fill('');
  await regenerate.click();
  await expect(menuName).toHaveValue('Library Genres');
  await expect(labelInput(page, 'not_found')).toHaveValue('No Genres found');
  const visibility = form.locator('details').filter({ has: page.locator('summary').getByText('Visibility', { exact: true }) });
  await visibility.locator('> summary').click();
  await page.getByLabel('Hierarchical', { exact: true }).check();
  await expect(labelInput(page, 'parent_item')).toHaveValue('Parent Genre');
  await expect(labelInput(page, 'popular_items')).toHaveValue('');
  await page.getByRole('button', { name: 'Validate' }).click();
  const compiled = await effectiveArgs(page);
  expect(compiled.labels).toMatchObject({ menu_name: 'Library Genres', parent_item: 'Parent Genre' });
  expect(compiled.labels).not.toHaveProperty('popular_items');
  await automatic.selectOption('false');
  await expect(regenerate).toBeHidden();
  await expect(menuName).toHaveValue('Library Genres');
  await menuName.fill('Saved Genres');
  const saved = captureTaxonomySave(page, 'authoring_genre');
  await page.getByRole('button', { name: /^(Save taxonomy|Activate Taxonomy)$/ }).click();
  await reopenTaxonomyFromList(page, playground.serverUrl, await saved, 'Genres', 'Active');
  await page.getByRole('radio', { name: 'Expert', exact: true }).click();
  await summary.click();
  await expect(automatic).toHaveValue('false');
  await expect(menuName).toHaveValue('Saved Genres');
  await reset.click();
  await expect(automatic).toHaveValue('');
  await expect(menuName).toHaveValue('Genres');
  await expect(page.locator('#wpessential-taxonomy-label-menu-name-label-state')).toHaveText('Generated');
  await summary.click();
  await expect(reset).toBeHidden();
  const accessibility = await new AxeBuilder({ page }).include('#wpessential-taxonomy-root').analyze();
  expect(accessibility.violations).toEqual([]);
});
