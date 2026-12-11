import { expect } from '@playwright/test';

export async function openTaxonomySection(page, { level, section }) {
  if (level) await page.getByRole('radio', { name: level, exact: true }).click();

  const legacy = {
    'Expert controls': ['REST API & editor', 'Rewrite & query variable policy', 'Taxonomy capability map'],
    'Advanced visibility & admin policy': ['Appearance', 'REST API policy', 'Bounded runtime defaults'],
    'Customize labels': ['Labels'],
  };
  if (legacy[section]) {
    for (const current of legacy[section]) await openTaxonomySection(page, { section: current });
    return;
  }
  const title = page.getByRole('heading', { name: section, exact: true });
  const summary = title.locator('..');
  const details = summary.locator('..');
  await expect(details).toHaveCount(1);
  if ((await details.getAttribute('open')) === null) await summary.click();
  await expect(details).toHaveAttribute('open', '');
}
