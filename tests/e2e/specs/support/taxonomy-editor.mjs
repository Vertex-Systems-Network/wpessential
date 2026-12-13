import { expect } from '@playwright/test';

export async function openTaxonomySection(page, { level, section }) {
  if (level) await page.getByRole('radio', { name: level, exact: true }).click();

  if (section === 'Explicit overrides') {
    const summary = page
      .locator('#wpessential-taxonomy-diagnostics details > summary')
      .filter({ hasText: section });
    const details = summary.locator('..');
    await expect(details).toHaveCount(1);
    if ((await details.getAttribute('open')) === null) await summary.click();
    await expect(details).toHaveAttribute('open', '');
    return;
  }

  const legacy = {
    'Expert controls': ['REST API & editor', 'Rewrite & query variable policy', 'Capability Map', 'Defaults'],
    'Advanced visibility & admin policy': ['Appearance', 'REST API'],
    'Taxonomy capability map': ['Capability Map'],
    'Bounded runtime defaults': ['Defaults'],
    'REST API policy': ['REST API'],
    'Customize labels': ['Labels'],
  };
  if (legacy[section]) {
    for (const current of legacy[section]) await openTaxonomySection(page, { section: current });
    return;
  }
  const exactSection = new RegExp(`^\\s*${section.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`);
  const title = page
    .locator('.wpe-ui-builder-workspace__option-panels > details > summary .wpe-ui-builder-workspace__summary-title')
    .filter({ hasText: exactSection });
  const summary = title.locator('..');
  const details = summary.locator('..');
  await expect(details).toHaveCount(1);
  if ((await details.getAttribute('open')) === null) await summary.click();
  await expect(details).toHaveAttribute('open', '');
}
