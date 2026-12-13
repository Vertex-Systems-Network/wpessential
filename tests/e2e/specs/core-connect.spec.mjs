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
  const directory = path.resolve(process.cwd(), 'test-results', 'core-connect');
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

test.afterAll(async () => {
  await playground?.server?.close();
});

const screens = [
  ['wpessential-demos', 'Start from a ready-made site'],
  ['wpessential-elements', 'Blocks & widgets'],
  ['wpessential-ai', 'Connect your AI assistant'],
  // The Account screen validates the seeded token and can clear the deliberately fake E2E token.
  // Visit Docs first so it still exercises an authenticated route.
  ['wpessential-docs', 'Learn WPEssential'],
  ['wpessential-license', 'Account & subscription'],
];

async function expectNoAxeViolations(page) {
  await settled(page);
  const results = await new AxeBuilder({ page }).include('[data-wpessential-surface="core"]').analyze();
  expect(results.violations.map((violation) => violation.id)).toEqual([]);
}

test('every connect screen renders in light mode without axe violations', async ({ page }) => {
  for (const [slug, heading] of screens) {
    await visitCore(page, slug);
    await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
    await expectNoAxeViolations(page);
    await screenshot(page, `${slug}-light`);
  }
});

test('Elements show empty states until a module registers builder elements', async ({ page }) => {
  await visitCore(page, 'wpessential-elements');
  await expect(page.getByRole('heading', { name: 'No Gutenberg blocks yet' })).toBeVisible();
  await expect(page.locator('#wpe-elements-gutenberg')).toHaveCount(0);
  await expectNoAxeViolations(page);
  await page.getByRole('link', { name: /Elementor/ }).first().click();
  await expect(page.getByRole('heading', { name: 'No Elementor widgets yet' })).toBeVisible();
  await expect(page.locator('#wpe-elements-elementor')).toHaveCount(0);
});

test('AI Connect is free: its switches show without Premium', async ({ page }) => {
  await visitCore(page, 'wpessential-ai');
  await expect(page.getByRole('heading', { name: 'Connect your AI assistant' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'AI Connect is a Premium module' })).toHaveCount(0);
  await expectNoAxeViolations(page);

  await visitCore(page, 'wpessential-modules');
  const card = page.locator('[data-wpe-module]').filter({ has: page.getByRole('heading', { name: 'AI Connect' }) });
  await expect(card.getByRole('link', { name: 'Premium' })).toHaveCount(0);
});

test('shared dropdown stays inside the viewport near its bottom edge', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 480 });
  await visitCore(page, 'wpessential-ai');
  await page.evaluate(() => {
    const fixture = document.createElement('div');
    fixture.style.marginTop = '700px';
    const select = document.createElement('select');
    select.name = 'viewport-fixture';
    for (const name of ['Claude', 'ChatGPT', 'Cursor', 'VS Code', 'Gemini', 'Other']) {
      select.add(new Option(name, name));
    }
    fixture.append(select);
    document.querySelector('[data-wpessential-surface="core"]').append(fixture);
  });
  const dropdown = page.locator('select[name="viewport-fixture"]').locator('..');
  await expect(dropdown.locator('.wpe-dd__button')).toBeVisible();
  await dropdown.evaluate((element) => element.scrollIntoView({ block: 'end' }));
  await dropdown.locator('.wpe-dd__button').click();
  const panel = dropdown.locator('.wpe-dd__panel');
  await expect(panel).toBeVisible();
  await expect(dropdown).toHaveClass(/opens-up/);
  const bounds = await panel.boundingBox();
  expect(bounds.y).toBeGreaterThanOrEqual(0);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(480);
  await expect(panel.locator('[role="option"]', { hasText: 'Cursor' }).first()).toBeVisible();
});

test('dark mode is saved per user and every screen passes axe in dark', async ({ page }) => {
  await visitCore(page, 'wpessential');
  // The headless browser resolves "system" to light, so one switch saves dark in place over AJAX.
  await page.locator('[data-wpe-mode-form] button[type="submit"]').click();
  await expect(page.locator('body')).toHaveClass(/wpe-mode-dark/);
  await page.reload();
  await expect(page.locator('body'), 'the AJAX mode switch must be saved').toHaveClass(/wpe-mode-dark/);

  for (const [slug] of screens) {
    await visitCore(page, slug);
    await expect(page.locator('body')).toHaveClass(/wpe-mode-dark/);
    await expectNoAxeViolations(page);
    await screenshot(page, `${slug}-dark`);
  }
});
