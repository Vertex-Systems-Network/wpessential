import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { openTaxonomySection } from './support/taxonomy-editor.mjs';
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

test('Taxonomy editor omits setting search and uses the shared visibility levels', async ({ page }) => {
  await visitTaxonomies(page);

  await expect(page.getByLabel('Find setting')).toHaveCount(0);
  await expect(page.locator('#wpessential-taxonomy-find-setting')).toHaveCount(0);
  const essential = page.getByRole('radio', { name: 'Essential', exact: true });
  const advanced = page.getByRole('radio', { name: 'Advanced', exact: true });
  const expert = page.getByRole('radio', { name: 'Expert', exact: true });
  const advancedSection = page.locator('#wpessential-taxonomy-tier-advanced');
  await expect(advancedSection).toBeHidden();
  await expect(essential).toBeChecked();

  await advanced.click();
  await openTaxonomySection(page, { section: 'Advanced visibility & admin policy' });
  await expect(advancedSection).toBeVisible();
  await expect(advanced).toBeChecked();
  await openTaxonomySection(page, { section: 'REST API policy' });
  await expect(page.getByLabel('REST namespace')).toBeVisible();

  await expert.click();
  await expect(expert).toBeChecked();
  await openTaxonomySection(page, { section: 'Rewrite & query variable policy' });
  await expect(page.getByLabel('Rewrite mode')).toBeVisible();

  await essential.click();
  await expect(advancedSection).toBeHidden();
  await expect(page.locator('#wpessential-taxonomy-tier-expert')).toBeHidden();

  const accessibility = await new AxeBuilder({ page })
    .include('#wpessential-taxonomy-root')
    .analyze();
  expect(
    accessibility.violations,
    `Axe violations with shared Taxonomy levels: ${JSON.stringify(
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
