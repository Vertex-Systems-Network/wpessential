import { expect } from '@playwright/test';
import { clickRowAction } from './row-actions.mjs';

/**
 * The Taxonomy list and the Add/Edit editor are separate pages. Saves the editor, then opens the
 * list, checks the saved row and follows its Edit button back into the editor.
 *
 * WordPress Playground runs on SQLite, where the plugin keeps definitions in memory for the
 * request only, so the list is served the definition the save returned (as the CPT spec does).
 */
/** Call before clicking Save: resolves to the definition the save returned. */
export function captureTaxonomySave(page) {
  return new Promise((resolve, reject) => {
    const matcher = '**/wp-admin/admin-ajax.php';
    const onRequest = async (route) => {
      const params = new URLSearchParams(route.request().postData() ?? '');
      if (params.get('type') !== 'taxonomy.save') {
        await route.fallback();
        return;
      }
      try {
        // Read and fulfill before navigation starts, so Playwright does not lose
        // the response body when a first-save redirect unloads the document.
        const response = await route.fetch();
        const body = await response.json();
        expect(body.success, 'The taxonomy save must succeed.').toBe(true);
        await route.fulfill({ response });
        await page.unroute(matcher, onRequest);
        resolve(body.data.definition);
      } catch (error) {
        reject(error);
        // The route may already be fulfilled if navigation closes the page.
        await route.abort().catch(() => {});
      }
    };
    page.route(matcher, onRequest).catch(reject);
  });
}

/** Opens the list page served with the given definitions, then refreshes it. */
export async function showTaxonomiesInList(page, serverUrl, definitions) {
  await page.route('**/wp-admin/admin-ajax.php', async (route) => {
    const params = new URLSearchParams(route.request().postData() ?? '');
    if (params.get('type') !== 'taxonomy.list') {
      await route.fallback();
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { definitions } }),
    });
  });

  await page.goto(`${serverUrl}/wp-admin/admin.php?page=wpessential-taxonomies`, {
    waitUntil: 'domcontentloaded',
  });
  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect(page.getByText('Taxonomies refreshed.')).toBeVisible();
}

export async function reopenTaxonomyFromList(page, serverUrl, definition, ...rowTexts) {
  const key = definition.payload.taxonomy_key;
  await showTaxonomiesInList(page, serverUrl, [definition]);
  const row = page.locator('[data-wpessential-taxonomy-row]').filter({ hasText: key });
  await expect(row).toBeVisible();
  for (const text of rowTexts) {
    await expect(row).toContainText(text);
  }
  await clickRowAction(row, 'Edit');
  await page.waitForURL(/page=wpessential-taxonomy&definition=/);
  await expect(page.getByLabel('Taxonomy key')).toHaveValue(key);
  await expect(page.locator('#wpessential-taxonomy-root')).not.toHaveAttribute('aria-busy', 'true');
  return row;
}

export async function expectTaxonomySaved(page) {
  await expect(page.locator('#wpessential-taxonomy-root'))
    .toHaveAttribute('data-wpessential-taxonomy-dirty', 'false');
  await expect(page.locator('#wpessential-taxonomy-id')).not.toHaveValue('');
}
