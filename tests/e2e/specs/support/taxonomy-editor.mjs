import { expect } from '@playwright/test';

export async function openTaxonomySection(page, { level, section }) {
  if (level) await page.getByRole('radio', { name: level, exact: true }).click();

  section = ({ 'Expert controls': 'REST API & editor', 'Advanced visibility & admin policy': 'Appearance', 'Customize labels': 'Labels' })[section] || section;
  const summary = page.locator('.wpe-ui-builder-workspace__option-panels details > summary')
    .filter({ has: page.getByText(section, { exact: true }) });
  const details = summary.locator('..').first();
  await expect(details).toHaveCount(1);
  if ((await details.getAttribute('open')) === null) await summary.click();
  await expect(details).toHaveAttribute('open', '');
}
