import { BASE, expect, test, wp } from '../support/audit.mjs';

test('Kit block inspector tabs map settings and reset defaults without touching block support or inner blocks', async ({ page }) => {
  const postId = Number(wp('post create --post_type=post --post_status=draft --post_title="WP9 inspector acceptance" --porcelain'));
  expect(postId).toBeGreaterThan(0);

  try {
    const response = await page.goto(`${BASE}/wp-admin/post.php?post=${postId}&action=edit`, { waitUntil: 'load' });
    expect(response?.status()).toBe(200);
    await page.waitForFunction(() => window.wp?.data && window.wp.blocks.getBlockType('wpessential/container'));
    const welcome = page.getByRole('dialog', { name: 'Welcome to the editor' });
    if (await welcome.count()) {
      await welcome.getByRole('button', { name: 'Close', exact: true }).click();
    }
    const containerId = await page.evaluate(() => {
      const block = window.wp.blocks.createBlock('wpessential/container', {
        anchor: 'wp9-anchor',
        direction: { base: 'column' },
        layout: 'grid',
      });
      const paragraph = window.wp.blocks.createBlock('core/paragraph', { content: 'Nested content survives reset.' });
      const editor = window.wp.data.dispatch('core/block-editor');
      editor.insertBlock(block);
      editor.replaceInnerBlocks(block.clientId, [ paragraph ], false);
      const inserted = window.wp.data.select('core/block-editor').getBlock(block.clientId);
      if (inserted.innerBlocks.length !== 1 || inserted.innerBlocks[ 0 ].attributes.content !== 'Nested content survives reset.') {
        throw new Error('The nested paragraph fixture was not inserted into the container.');
      }
      editor.selectBlock(block.clientId);
      return block.clientId;
    });

    const inspector = page.locator('.block-editor-block-inspector');
    await page.getByRole('tab', { name: 'Block', exact: true }).click();
    const contentTab = inspector.getByRole('tab', { name: 'Content', exact: true });
    const styleTab = inspector.getByRole('tab', { name: 'Style', exact: true });
    const advancedTab = inspector.getByRole('tab', { name: 'Advanced', exact: true });
    await expect(contentTab).toBeVisible();
    await expect(styleTab).toBeVisible();
    await expect(advancedTab).toBeVisible();
    await expect(inspector.getByText('HTML element', { exact: true })).toBeVisible();
    await styleTab.click();
    await expect(inspector.getByText('Layout mode', { exact: true })).toBeVisible();
    await advancedTab.click();
    const advancedPanel = inspector.getByRole('button', { name: 'Layout & effects', exact: true });
    await expect(advancedPanel).toBeVisible();
    await expect(advancedPanel).toHaveAttribute('aria-expanded', 'true');
    await expect(inspector.getByText('Entrance animation', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Reset to default', exact: true }).click();
    await expect.poll(() => page.evaluate((id) => {
      const block = window.wp.data.select('core/block-editor').getBlock(id);
      return {
        anchor: block.attributes.anchor,
        direction: block.attributes.direction,
        layout: block.attributes.layout,
        nested: block.innerBlocks.map((child) => child.attributes.content || ''),
      };
    }, containerId)).toEqual({
      anchor: 'wp9-anchor',
      direction: { base: 'row' },
      layout: 'flex',
      nested: ['Nested content survives reset.'],
    });
  } finally {
    wp(`post delete ${postId} --force`);
  }
});
