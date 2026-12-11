import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { runCLI } from '@wp-playground/cli';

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

async function chooseHouseDropdown(page, label, value) {
  const select = page.getByLabel(label);
  await select.evaluate(node => {
    for (let parent = node.parentElement; parent; parent = parent.parentElement) {
      if (parent instanceof HTMLDetailsElement) parent.open = true;
    }
  });
  const wrap = select.locator('xpath=..');
  await wrap.locator('.wpe-dd__button').click();
  await wrap.locator(`.wpe-dd__option[data-value="${value}"]`).click();
  await expect(select).toHaveValue(value);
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
      ],
    },
  });
});

test.afterAll(async () => {
  await playground?.server?.close();
});

test('packaged Taxonomy tier navigation preserves hidden values and authors truthful inherited visibility', async ({ page }) => {
  await visitTaxonomies(page);

  const essential = page.getByRole('radio', { name: 'Essential', exact: true });
  const advanced = page.getByRole('radio', { name: 'Advanced', exact: true });
  const expert = page.getByRole('radio', { name: 'Expert', exact: true });
  const advancedSection = page.locator('#wpessential-taxonomy-tier-advanced');
  const expertSection = page.locator('#wpessential-taxonomy-tier-expert');
  const tierStatus = page.locator('#wpessential-taxonomy-tier-status');

  await expect(essential).toBeChecked();
  await expect(advanced).not.toBeChecked();
  await expect(expert).not.toBeChecked();
  await expect(advancedSection).toBeHidden();
  await expect(expertSection).toBeHidden();
  await expect(tierStatus).toContainText('Essential controls are shown');

  await advanced.click();
  await expect(essential).not.toBeChecked();
  await expect(advanced).toBeChecked();
  await page.locator('.wpe-ui-builder-workspace__option-panels details > summary')
    .filter({ has: page.locator('.wpe-ui-builder-workspace__summary-title').getByText('Advanced visibility & admin policy', { exact: true }) }).click();
  await expect(advancedSection).toBeVisible();
  await expect(expertSection).toBeHidden();
  await expect(tierStatus).toContainText('Essential and Advanced controls are shown');

  const showUi = page.getByLabel('Show Admin UI');
  const publiclyQueryable = page.getByLabel('Publicly queryable');
  const showInMenu = page.getByLabel('Show in menu');
  const showInNavMenus = page.getByLabel('Show in navigation menus');
  const showTagcloud = page.getByLabel('Show tag cloud');
  const showInQuickEdit = page.getByLabel('Show in quick edit');

  await expect(showUi).toHaveValue('inherit');
  await expect(publiclyQueryable).toHaveValue('inherit');
  await expect(showTagcloud).toHaveValue('inherit');
  await expect(
    page.locator('[data-wpessential-taxonomy-inheritance-state="publicly_queryable"]'),
  ).toHaveText('Default / inherited');

  await chooseHouseDropdown(page, 'Show Admin UI', 'true');
  await chooseHouseDropdown(page, 'Publicly queryable', 'false');
  await chooseHouseDropdown(page, 'Show in menu', 'false');
  await chooseHouseDropdown(page, 'Show in navigation menus', 'true');
  await chooseHouseDropdown(page, 'Show in quick edit', 'false');

  await expect(
    page.locator('[data-wpessential-taxonomy-inheritance-state="show_ui"]'),
  ).toHaveText('Explicit: enabled');
  await expect(
    page.locator('[data-wpessential-taxonomy-inheritance-state="publicly_queryable"]'),
  ).toHaveText('Explicit: disabled');

  await essential.click();
  await expect(advancedSection).toBeHidden();
  await advanced.click();
  const advancedDisclosure = advancedSection.locator('..');
  if ((await advancedDisclosure.getAttribute('open')) === null) {
    await advancedDisclosure.locator(':scope > summary').click();
  }
  await expect(publiclyQueryable).toHaveValue('false');
  await expect(showInMenu).toHaveValue('false');
  await expect(showInNavMenus).toHaveValue('true');
  await expect(showInQuickEdit).toHaveValue('false');
  await expect(showTagcloud).toHaveValue('inherit');

  await page.getByLabel('Taxonomy key').fill('tier_genre');
  await page.getByRole('textbox', { name: 'Plural name', exact: true }).fill('Genres');
  await page.getByRole('textbox', { name: 'Singular name', exact: true }).fill('Genre');
  await page.getByRole('button', { name: 'Validate' }).click();

  const explicit = await effectiveArgs(page);
  expect(explicit).toMatchObject({
    public: true,
    hierarchical: false,
    show_in_rest: true,
    show_ui: true,
    publicly_queryable: false,
    show_in_menu: false,
    show_in_nav_menus: true,
    show_in_quick_edit: false,
  });
  expect(explicit).not.toHaveProperty('show_tagcloud');

  await chooseHouseDropdown(page, 'Publicly queryable', 'inherit');
  await page.getByRole('button', { name: 'Validate' }).click();
  const inherited = await effectiveArgs(page);
  expect(inherited).not.toHaveProperty('publicly_queryable');
  expect(inherited.show_ui).toBe(true);
  expect(inherited.show_in_menu).toBe(false);

  await expert.click();
  const expertDisclosure = expertSection.locator('..');
  if ((await expertDisclosure.getAttribute('open')) === null) {
    await page.locator('.wpe-ui-builder-workspace__option-panels details > summary')
      .filter({ has: page.locator('.wpe-ui-builder-workspace__summary-title').getByText('Expert controls', { exact: true }) }).click();
  }
  await expect(advancedSection).toBeVisible();
  await expect(expertSection).toBeVisible();
  await expect(expert).toBeChecked();
  await expect(expertSection).toContainText('REST controller provider');
  await expect(page.locator('#wpessential-taxonomy-rest-policy')).toContainText('REST namespace');

  await essential.focus();
  await expect(essential).toBeFocused();
  await advanced.focus();
  await expect(advanced).toBeFocused();
  await expert.focus();
  await expect(expert).toBeFocused();

  const accessibility = await new AxeBuilder({ page })
    .include('#wpessential-taxonomy-root')
    .analyze();
  expect(
    accessibility.violations,
    `Axe violations with Expert tier visible: ${JSON.stringify(
      accessibility.violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        targets: violation.nodes.map((node) => node.target),
      })),
      null,
      2,
    )}`,
  ).toEqual([]);
});

test('packaged Taxonomy validation explains dormant child policies without discarding authored values', async ({ page }) => {
  await visitTaxonomies(page);

  await page.getByLabel('Taxonomy key').fill('dormant_policy_genre');
  await page.getByRole('textbox', { name: 'Plural name', exact: true }).fill('Dormant Policy Genres');
  await page.getByRole('textbox', { name: 'Singular name', exact: true }).fill('Dormant Policy Genre');

  await page.getByRole('radio', { name: 'Advanced', exact: true }).click();
  const advancedSection = page.locator('#wpessential-taxonomy-tier-advanced');
  const advancedDisclosure = advancedSection.locator('..');
  if ((await advancedDisclosure.getAttribute('open')) === null) {
    await page.locator('.wpe-ui-builder-workspace__option-panels details > summary')
      .filter({ has: page.locator('.wpe-ui-builder-workspace__summary-title').getByText('Advanced visibility & admin policy', { exact: true }) }).click();
  }
  const showUi = page.getByLabel('Show Admin UI');
  const publiclyQueryable = page.getByLabel('Publicly queryable');
  const showInMenu = page.getByLabel('Show in menu');
  await chooseHouseDropdown(page, 'Show Admin UI', 'false');
  await chooseHouseDropdown(page, 'Show in menu', 'true');
  await chooseHouseDropdown(page, 'Publicly queryable', 'false');

  await page.getByRole('radio', { name: 'Expert', exact: true }).click();
  const expertSection = page.locator('#wpessential-taxonomy-tier-expert');
  const expertDisclosure = expertSection.locator('..');
  if ((await expertDisclosure.getAttribute('open')) === null) {
    await page.locator('.wpe-ui-builder-workspace__option-panels details > summary')
      .filter({ has: page.locator('.wpe-ui-builder-workspace__summary-title').getByText('Expert controls', { exact: true }) }).click();
  }
  const queryVarMode = page.getByLabel('Query variable mode');
  const queryVarName = page.getByLabel('Custom query variable name');
  await chooseHouseDropdown(page, 'Query variable mode', 'custom');
  await queryVarName.fill('dormant_policy_query');

  await page.getByRole('button', { name: 'Validate' }).click();
  await expect(
    page.locator('[data-wpessential-taxonomy-validation-summary]'),
  ).toContainText('Validation passed with');
  const warnings = page.locator(
    '[data-wpessential-taxonomy-validation-severity="compatibility_warning"]',
  );
  await expect(warnings).toHaveCount(2);
  await expect(warnings.filter({ hasText: 'WordPress forces show_in_menu=false' })).toHaveCount(1);
  await expect(warnings.filter({ hasText: 'front-end query_var to false' })).toHaveCount(1);

  await expect(showInMenu).toHaveValue('true');
  await expect(queryVarMode).toHaveValue('custom');
  await expect(queryVarName).toHaveValue('dormant_policy_query');

  await chooseHouseDropdown(page, 'Show Admin UI', 'true');
  await chooseHouseDropdown(page, 'Publicly queryable', 'true');
  await page.getByRole('button', { name: 'Validate' }).click();
  await expect(
    page.locator('[data-wpessential-taxonomy-validation-summary]'),
  ).toHaveText('Validation passed. No blocking issues found.');
  await expect(
    page.locator('[data-wpessential-taxonomy-validation-severity="compatibility_warning"]'),
  ).toHaveCount(0);
  await expect(showInMenu).toHaveValue('true');
  await expect(queryVarMode).toHaveValue('custom');
  await expect(queryVarName).toHaveValue('dormant_policy_query');

  const accessibility = await new AxeBuilder({ page })
    .include('#wpessential-taxonomy-root')
    .analyze();
  expect(
    accessibility.violations,
    `Axe violations with dormant-policy diagnostics visible: ${JSON.stringify(
      accessibility.violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        targets: violation.nodes.map((node) => node.target),
      })),
      null,
      2,
    )}`,
  ).toEqual([]);
});
