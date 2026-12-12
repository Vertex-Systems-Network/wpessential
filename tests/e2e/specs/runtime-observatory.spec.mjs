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

async function visitAdminPage(page, slug) {
  const response = await page.goto(
    `${playground.serverUrl}/wp-admin/admin.php?page=${slug}`,
    { waitUntil: 'domcontentloaded' },
  );

  expect(response, `${slug} navigation should return a response.`).not.toBeNull();
  expect(response?.ok(), `${slug} should return a successful HTTP response.`).toBe(true);

  const root = page.locator('#wpessential-admin-root');
  await expect(root).toBeVisible();
  return root;
}

async function visitRuntimeObservatory(page) {
  return visitAdminPage(page, 'wpessential-status');
}

async function visitCustomPostTypes(page) {
  return visitAdminPage(page, 'wpessential-cpt');
}

async function visitCustomPostTypeList(page) {
  return visitAdminPage(page, 'wpessential-post-types');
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

test('packaged Runtime Observatory renders and progressively enhances', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => {
    pageErrors.push(error.message);
  });

  const root = await visitRuntimeObservatory(page);

  await expect(page.getByRole('heading', { name: 'System status', level: 1 })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Runtime observatory' })).toBeVisible();

  const runtime = root.locator('#wpe-status-runtime');
  await expect(runtime).toContainText(/Framework version.*3\.3\.4/);
  await expect(runtime).toContainText(/WordPress core version\.\s*7\.1/);
  await expect(runtime).toContainText(/Server PHP version\.\s*8\.2/);
  await expect(runtime).toContainText(/Kernel booted\s*.*yes/);
  await expect(runtime).toContainText(/Multisite\s*.*no/);
  await expect(
    page.getByRole('table', { name: 'WPEssential module commercial inventory' }),
  ).toBeVisible();

  await expect(root).toHaveAttribute('data-wpessential-surface', 'runtime-observatory');
  await expect(root).toHaveAttribute('data-wpessential-enhanced', 'ready');
  expect(pageErrors, `Unexpected browser page errors: ${pageErrors.join(' | ')}`).toEqual([]);
});

test('packaged Custom Post Types Builder renders canonical management controls', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => {
    pageErrors.push(error.message);
  });

  const root = await visitCustomPostTypes(page);

  await expect(page.getByRole('heading', { name: 'Custom Post Types', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Add custom post type', level: 2 })).toBeVisible();
  await expect(page.getByLabel('Post type key')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Plural name', exact: true })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Singular name', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Validate' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^(Save custom post type|Activate Custom Post Type)$/ })).toBeVisible();
  await expect(root).toHaveAttribute('data-wpessential-surface', 'custom-post-types');
  await expect(root).toHaveAttribute('data-wpessential-enhanced', 'ready');

  await visitCustomPostTypeList(page);
  await expect(page.locator('#wpessential-cpt-table')).toBeVisible();
  await expect(page.locator('#wpessential-cpt-table tbody tr[data-wpessential-cpt-row]:not([data-wpe-existing])')).toHaveCount(0);
  expect(pageErrors, `Unexpected CPT Builder browser errors: ${pageErrors.join(' | ')}`).toEqual([]);
});

test('packaged CPT preflight blocks invalid candidates without persisting and passes valid candidates', async ({ page }) => {
  await visitCustomPostTypes(page);

  await page.getByLabel('Post type key').fill('post');
  await page.getByRole('textbox', { name: 'Plural name', exact: true }).fill('Posts');
  await page.getByRole('textbox', { name: 'Singular name', exact: true }).fill('Post');
  await page.getByRole('button', { name: 'Validate' }).click();

  const validation = page.locator('#wpessential-cpt-validation');
  await expect(validation).toBeVisible();
  await expect(validation).toContainText(/Validation blocked by \d+ issue/);
  await expect(validation).toContainText('reserved by WordPress');

  await page.getByLabel('Post type key').fill('library_book');
  await page.getByRole('textbox', { name: 'Plural name', exact: true }).fill('Books');
  await page.getByRole('textbox', { name: 'Singular name', exact: true }).fill('Book');
  await page.getByRole('button', { name: 'Validate' }).click();

  await expect(validation).toBeVisible();
  await expect(validation).toContainText('Validation passed. No blocking issues found.');

  // Validation never saves: the list still has no plugin-owned definitions.
  await visitCustomPostTypeList(page);
  await expect(page.locator('#wpessential-cpt-table tbody tr[data-wpessential-cpt-row]:not([data-wpe-existing])')).toHaveCount(0);
});

test('plugin-owned Runtime Observatory has zero axe violations', async ({ page }) => {
  await visitRuntimeObservatory(page);

  const results = await new AxeBuilder({ page })
    .include('#wpessential-admin-root')
    .analyze();

  const evidenceDirectory = path.resolve(process.cwd(), 'test-results');
  await fs.mkdir(evidenceDirectory, { recursive: true });
  await fs.writeFile(
    path.join(evidenceDirectory, 'axe-runtime-observatory.json'),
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
    `Axe violations in WPE-owned Runtime Observatory:\n${JSON.stringify(summary, null, 2)}`,
  ).toEqual([]);
});

test('plugin-owned Custom Post Types Builder has zero axe violations', async ({ page }) => {
  await visitCustomPostTypes(page);

  const results = await new AxeBuilder({ page })
    .include('#wpessential-admin-root')
    .analyze();

  const evidenceDirectory = path.resolve(process.cwd(), 'test-results');
  await fs.mkdir(evidenceDirectory, { recursive: true });
  await fs.writeFile(
    path.join(evidenceDirectory, 'axe-custom-post-types.json'),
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
    `Axe violations in WPE-owned Custom Post Types Builder:\n${JSON.stringify(summary, null, 2)}`,
  ).toEqual([]);
});
