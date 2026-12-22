import fs from 'node:fs';

import { BASE, expect, test, wp } from '../support/audit.mjs';

function blockAttributes(content, blockName) {
  const marker = `<!-- wp:${blockName}`;
  const start = content.indexOf(marker);
  if (start < 0) throw new Error(`Missing ${blockName} in paired demo`);
  const commentEnd = content.indexOf('-->', start);
  const objectStart = content.indexOf('{', start + marker.length);
  if (objectStart < 0 || objectStart > commentEnd) throw new Error(`Missing ${blockName} attributes`);

  let depth = 0;
  let quoted = false;
  let escaped = false;
  for (let cursor = objectStart; cursor < commentEnd; cursor += 1) {
    const character = content[cursor];
    if (quoted) {
      if (escaped) escaped = false;
      else if (character === '\\') escaped = true;
      else if (character === '"') quoted = false;
      continue;
    }
    if (character === '"') quoted = true;
    else if (character === '{') depth += 1;
    else if (character === '}' && --depth === 0) return JSON.parse(content.slice(objectStart, cursor + 1));
  }
  throw new Error(`Unterminated ${blockName} attributes`);
}

test('Paired demo omits schema defaults and WordPress projects them on import', async () => {
  const demoPath = new URL('../../theme-fixtures/hi-wpessential/demos/essential/gutenberg/content.json', import.meta.url);
  test.skip(!fs.existsSync(demoPath), 'Requires the pinned paired Hi WPEssential theme fixture.');
  const demo = JSON.parse(fs.readFileSync(demoPath, 'utf8'));
  const home = demo.content.find(({ key }) => key === 'home');
  expect(home).toBeTruthy();
  const attrs = blockAttributes(home.content, 'wpessential/container');
  expect(attrs).not.toHaveProperty('layout');
  expect(attrs).not.toHaveProperty('contentWidth');
  expect(attrs.direction).toEqual({ base: 'column' });
  expect(attrs.cssClass).toContain('wpe-ess-hero');
  const encoded = Buffer.from(JSON.stringify(attrs)).toString('base64');
  const result = JSON.parse(wp(`eval '$attrs = json_decode(base64_decode("${encoded}"), true); $content = "<!-- wp:wpessential/container " . wp_json_encode($attrs) . " /-->"; $blocks = parse_blocks($content); $saved = $blocks[0]["attrs"]; $type = WP_Block_Type_Registry::get_instance()->get_registered("wpessential/container"); echo wp_json_encode(["saved"=>$saved,"projected"=>$type->prepare_attributes_for_render($saved)]);'`));

  expect(result.saved).not.toHaveProperty('layout');
  expect(result.saved).not.toHaveProperty('contentWidth');
  expect(result.projected.layout).toBe('flex');
  expect(result.projected.contentWidth).toBe('boxed');
  expect(result.projected.direction).toEqual(attrs.direction);
  expect(result.projected.cssClass).toBe(attrs.cssClass);
});

test('WP11 content width inherits the Kit or saves a per-page and per-post override', async ({ page }) => {
  // The pattern picker can arrive after the first render or on editor reload.
  const picker = page.getByRole('dialog', { name: 'Choose a pattern' });
  await page.addLocatorHandler(picker, async () => {
    await picker.getByRole('button', { name: 'Close', exact: true }).click();
  });
  const entries = [
    { type: 'page', title: 'WP11 page width acceptance' },
    { type: 'post', title: 'WP11 post width acceptance' },
  ];
  const ids = entries.map(({ type, title }) => Number(wp(`post create --post_type=${type} --post_status=publish --post_title="${title}" --porcelain`)));
  expect(ids.every((id) => id > 0)).toBe(true);

  try {
    for (let index = 0; index < entries.length; index += 1) {
      const { type } = entries[index];
      const postId = ids[index];
      const response = await page.goto(`${BASE}/wp-admin/post.php?post=${postId}&action=edit`, { waitUntil: 'load' });
      expect(response?.status()).toBe(200);
      await page.waitForFunction(({ type, postId }) => {
        if (!window.wp?.plugins?.getPlugin('wpessential-content-width') || !window.wp?.coreData?.useEntityProp) return false;
        const record = window.wp.data.select('core').getEntityRecord('postType', type, postId);
        return !!record?.meta;
      }, { type, postId });
      const welcome = page.getByRole('dialog', { name: 'Welcome to the editor' });
      if (await welcome.count()) {
        await welcome.getByRole('button', { name: 'Close', exact: true }).click();
        await expect(welcome).toBeHidden();
      }
      const panel = page.locator('.wpessential-content-width-panel');
      if (!(await panel.getByText('Width source', { exact: true }).isVisible().catch(() => false))) {
        await page.getByRole('heading', { name: 'Content width', exact: true }).click();
      }
      await expect(panel.getByText('Width source', { exact: true })).toBeVisible();
      const mode = panel.getByRole('radio', { name: 'Custom', exact: true });
      await expect(mode).toBeVisible();
      await mode.check();
      await expect(mode).toBeChecked();
      // UnitControl can expose a textbox or spinbutton depending on WordPress.
      // The accessible field label is stable across the supported components.
      const width = panel.getByLabel('Custom content width', { exact: true });
      await expect(width).toBeVisible();
      await width.fill('840');
      await width.press('Tab');
      const unit = page.locator('.wpessential-content-width-panel').getByRole('combobox');
      await unit.selectOption('px');
      await page.evaluate(async () => {
        await window.wp.data.dispatch('core/editor').savePost();
      });
      await page.waitForFunction(() => !window.wp.data.select('core/editor').isSavingPost());

      const saved = JSON.parse(wp(`eval 'echo wp_json_encode(get_post_meta(${postId}, "_wpessential_content_width", true));'`));
      expect(saved).toMatchObject({ mode: 'custom', value: 840, unit: 'px' });
      const invalid = await page.evaluate(async ({ type, id }) => Promise.all([
        { mode: 'custom', value: 0, unit: 'px' },
        { mode: 'custom', value: 840, unit: 'bogus' },
      ].map(async (setting) => {
        try {
          await window.wp.apiFetch({
            path: `/wp/v2/${type === 'page' ? 'pages' : 'posts'}/${id}`,
            method: 'POST',
            data: { meta: { _wpessential_content_width: setting } },
          });
          return 200;
        } catch (error) {
          return error.data?.status ?? 0;
        }
      })), { type, id: postId });
      expect(invalid).toEqual([400, 400]);
      const frontend = await page.context().newPage();
      try {
        await frontend.goto(`${BASE}/?p=${postId}`, { waitUntil: 'load' });
        await expect.poll(() => frontend.locator('#wpessential-post-content-width-inline-css').count()).toBe(1);
        await expect.poll(() => frontend.evaluate(() => getComputedStyle(document.body).getPropertyValue('--wp--style--global--content-size').trim())).toBe('840px');
      } finally {
        await frontend.close();
      }

      await page.reload({ waitUntil: 'load' });
      await expect(page.getByRole('radio', { name: 'Custom', exact: true })).toBeChecked();
      const editorCanvas = page.frameLocator('iframe[name="editor-canvas"]').locator('.editor-styles-wrapper');
      await expect.poll(() => editorCanvas.evaluate((element) => getComputedStyle(element).getPropertyValue('--wp--style--global--content-size').trim())).toBe('840px');
      await page.getByRole('radio', { name: 'Default (Kit)', exact: true }).check();
      await page.evaluate(async () => {
        await window.wp.data.dispatch('core/editor').savePost();
      });
      await page.waitForFunction(() => !window.wp.data.select('core/editor').isSavingPost());

      const reset = JSON.parse(wp(`eval 'echo wp_json_encode(get_post_meta(${postId}, "_wpessential_content_width", true));'`));
      expect(reset).toEqual({ mode: 'default' });
      const defaultView = await page.context().newPage();
      try {
        await defaultView.goto(`${BASE}/?p=${postId}`, { waitUntil: 'load' });
        await expect(defaultView.locator('#wpessential-post-content-width-inline-css')).toHaveCount(0);
      } finally {
        await defaultView.close();
      }

    }
  } finally {
    ids.forEach((postId) => wp(`post delete ${postId} --force`));
  }
});

test('Free Kit blocks expose matching server and client inserter examples and the language pattern width', async ({ page }) => {
  const serverExamples = JSON.parse(wp('eval \'$types = WP_Block_Type_Registry::get_instance()->get_all_registered(); $out = array(); foreach ($types as $name => $type) { if (0 === strpos($name, "wpessential/")) { $out[$name] = $type->example; } } echo wp_json_encode($out);\''));
  const pattern = JSON.parse(wp('eval \'define("ICL_SITEPRESS_VERSION", "test"); add_filter("wpml_active_languages", "__return_empty_array"); \\WPEssential\\Platform\\SiteTools\\wpessential_ml_pattern(); echo wp_json_encode(WP_Block_Patterns_Registry::get_instance()->get_registered("wpessential/language-switcher"));\''));
  const postId = Number(wp('post create --post_type=post --post_status=draft --post_title="WP13 inserter preview acceptance" --porcelain'));
  expect(postId).toBeGreaterThan(0);

  try {
    const response = await page.goto(`${BASE}/wp-admin/post.php?post=${postId}&action=edit`, { waitUntil: 'load' });
    expect(response?.status()).toBe(200);
    await page.waitForFunction(() => window.wp?.blocks && window.wpessentialKit?.elements);
    const clientExamples = await page.evaluate(() => Object.keys(window.wpessentialKit.elements)
      .filter((name) => Object.prototype.hasOwnProperty.call(window.wpessentialKit.elements[name], 'example'))
      .map((name) => {
        const type = window.wp.blocks.getBlockType(`wpessential/${name}`);
        return { name: `wpessential/${name}`, example: type?.example, attributes: Object.keys(type?.attributes ?? {}) };
      }));

    expect(clientExamples.length).toBeGreaterThan(0);
    const clientNames = clientExamples.map(({ name }) => name).sort();
    // In the paired Free + Pro audit, Pro may register additional server-side blocks under the shared namespace.
    expect(Object.keys(serverExamples).sort()).toEqual(expect.arrayContaining(clientNames));
    for (const { name, example, attributes } of clientExamples) {
      expect(example?.attributes, `${name} client example attributes`).toBeTruthy();
      expect(Object.keys(example.attributes).length, `${name} client example is populated`).toBeGreaterThan(0);
      expect(serverExamples[name]?.attributes, `${name} server example attributes`).toBeTruthy();
      expect(Object.keys(example.attributes).every((key) => attributes.includes(key)), `${name} example attributes match the registered schema`).toBe(true);
      expect(serverExamples[name]).toEqual(example);
    }
    expect(clientExamples.find(({ name }) => name === 'wpessential/container')?.example.innerBlocks).toHaveLength(2);
    expect(clientExamples.find(({ name }) => name === 'wpessential/off-canvas')?.example.innerBlocks).toHaveLength(2);
    expect(pattern.viewportWidth).toBe(360);
    expect(pattern.content).toContain('[wpe_language_switcher]');
  } finally {
    wp(`post delete ${postId} --force`);
  }
});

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
        className: 'legacy-block-class',
        metadata: { name: 'Legacy block name' },
        direction: { base: 'column' },
        layout: 'grid',
        advPadding: { top: { base: '12px', mobile: '8px' }, right: { base: '16px' } },
      });
      const paragraph = window.wp.blocks.createBlock('core/paragraph', { content: 'Nested content survives reset.' });
      const editor = window.wp.data.dispatch('core/block-editor');
      editor.insertBlock(block);
      editor.replaceInnerBlocks(block.clientId, [ paragraph ], false);
      editor.selectBlock(block.clientId);
      return block.clientId;
    });
    const nestedContent = page.frameLocator('iframe').getByText('Nested content survives reset.', { exact: true });
    await expect(nestedContent).toBeVisible();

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
    await expect(inspector.getByRole('button', { name: 'Advanced', exact: true })).toHaveCount(0);
    const advancedPanel = inspector.getByRole('button', { name: 'Layout & positioning', exact: true });
    await expect(advancedPanel).toBeVisible();
    await expect(advancedPanel).toHaveAttribute('aria-expanded', 'true');
    const motionPanel = inspector.getByRole('button', { name: 'Motion & effects', exact: true });
    await motionPanel.click();
    await expect(inspector.getByText('Entrance animation', { exact: true })).toBeVisible();
    const offsetTop = inspector.getByRole('group', { name: 'Offset top', exact: true });
    await expect(offsetTop.locator('.wpek-range__head .wpek-breakpoint-picker--compact')).toBeVisible();
    const units = offsetTop.locator('.wpek-range__head .wpek-unit-picker');
    await units.locator('summary').click();
    await expect(units.getByRole('button', { name: 'rem', exact: true })).toBeVisible();
    await units.getByRole('button', { name: 'rem', exact: true }).click();
    await inspector.getByRole('button', { name: 'Attributes', exact: true }).click();
    await expect(inspector.getByRole('textbox', { name: 'HTML anchor', exact: true })).toHaveValue('wp9-anchor');
    await expect(inspector.getByRole('textbox', { name: 'CSS classes', exact: true })).toHaveValue('legacy-block-class');
    await expect(inspector.getByRole('textbox', { name: 'Block name', exact: true })).toHaveValue('Legacy block name');
    const paddingPanel = inspector.getByRole('button', { name: 'Padding', exact: true });
    await paddingPanel.click();
    const paddingControl = inspector.getByRole('group', { name: 'Padding', exact: true });
    await expect(paddingControl.getByRole('textbox', { name: 'Top side' })).toHaveValue('12');
    await expect.poll(() => page.evaluate((id) => window.wp.data.select('core/block-editor').getBlock(id).attributes.advPadding, containerId)).toMatchObject({
      top: { base: '12px', mobile: '8px' }, right: { base: '16px' },
    });

    await page.getByRole('button', { name: 'Reset to default', exact: true }).click();
    await expect.poll(() => page.evaluate((id) => {
      const block = window.wp.data.select('core/block-editor').getBlock(id);
      return {
        anchor: block.attributes.anchor,
        className: block.attributes.className,
        metadata: block.attributes.metadata,
        direction: block.attributes.direction,
        layout: block.attributes.layout,
      };
    }, containerId)).toEqual({
      anchor: 'wp9-anchor',
      className: 'legacy-block-class',
      metadata: { name: 'Legacy block name' },
      direction: { base: 'row' },
      layout: 'flex',
    });
    await expect(nestedContent).toBeVisible();
  } finally {
    wp(`post delete ${postId} --force`);
  }
});

test('Kit native spacing and border preserve legacy values and match the frontend', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  const run = (code) => wp('--user=admin eval \'eval(base64_decode("' + Buffer.from(code).toString('base64') + '"));\'').trim().split('\n').at(-1);
  const kitBackup = run('echo base64_encode(wp_json_encode(get_option("wpessential_site_kit", null)));');
  const attrs = {
    anchor: 'kit-parity-anchor', className: 'legacy-kit-class',
    outerPadding: { top: { desktop: '12px', mobile: '8px' } },
    outerBorder: { style: 'solid', width: { desktop: '4px', mobile: '2px' }, radius: { desktop: '10px' } },
    advMargin: { bottom: { desktop: '18px' } },
  };
  const content = '<!-- wp:wpessential/container ' + JSON.stringify(attrs) + ' --><!-- wp:paragraph --><p>Kit parity fixture</p><!-- /wp:paragraph --><!-- /wp:wpessential/container -->';
  const encoded = Buffer.from(content).toString('base64');
  const postId = Number(wp(`eval 'echo wp_insert_post(["post_type"=>"post","post_status"=>"publish","post_title"=>"Kit spacing parity","post_content"=>base64_decode("${encoded}")]);'`));
  expect(postId).toBeGreaterThan(0);
  const frontend = await page.context().newPage();
  try {
    run('$kit = get_option("wpessential_site_kit", []); $kit["version"] = 1; $kit["values"]["units"] = ["on"=>"px,rem","custom"=>[["n"=>"wpeunit","f"=>2,"b"=>"px"]]]; $kit["values"]["breakpoints"]["mobile"] = ["on"=>true,"w"=>767]; update_option("wpessential_site_kit", $kit); wp_clean_theme_json_cache(); echo "ready";');
    await frontend.setViewportSize({ width: 1600, height: 1000 });
    await page.goto(`${BASE}/wp-admin/post.php?post=${postId}&action=edit`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.wp?.data && window.wp.data.select('core/block-editor').getBlocks().some((b) => b.name === 'wpessential/container'));
    const welcome = page.getByRole('dialog', { name: 'Welcome to the editor' });
    if (await welcome.count()) await welcome.getByRole('button', { name: 'Close', exact: true }).click();
    const blockId = await page.evaluate(() => {
      const block = window.wp.data.select('core/block-editor').getBlocks().find((b) => b.name === 'wpessential/container');
      window.wp.data.dispatch('core/block-editor').selectBlock(block.clientId);
      return block.clientId;
    });
    const inspector = page.locator('.block-editor-block-inspector');
    await page.getByRole('tab', { name: 'Block', exact: true }).click();
    await inspector.getByRole('tab', { name: 'Advanced', exact: true }).click();
    const padding = inspector.getByRole('button', { name: 'Padding', exact: true });
    await padding.click();
    const paddingBox = inspector.getByRole('group', { name: 'Padding', exact: true });
    await expect(paddingBox.getByRole('textbox', { name: 'Top side' })).toHaveValue('12');
    await inspector.getByRole('button', { name: 'Border & shadow', exact: true }).click();
    await inspector.getByRole('button', { name: 'Border', exact: true }).click();
    const border = inspector.locator('.wpek-border-native');
    await expect(border).toHaveCount(1);
    await expect(border.getByRole('group', { name: 'Border width and colour', exact: true })).toBeVisible();
    const editorRoot = page.frameLocator('iframe[name="editor-canvas"]').locator('#block-' + blockId);
    const computed = (locator) => locator.evaluate((node) => {
      const style = getComputedStyle(node);
      return [style.paddingTop, style.borderTopWidth, style.borderTopStyle, style.borderTopLeftRadius, style.marginBottom];
    });
    await expect.poll(() => computed(editorRoot)).toEqual(['12px', '4px', 'solid', '10px', '18px']);
    await frontend.goto(`${BASE}/?p=${postId}`);
    const frontRoot = frontend.locator('#kit-parity-anchor');
    await expect.poll(() => computed(frontRoot)).toEqual(await computed(editorRoot));
    await expect(frontRoot).toHaveClass(/legacy-kit-class/);
    await paddingBox.getByRole('textbox', { name: 'Top side' }).fill('20');
    await paddingBox.getByRole('textbox', { name: 'Top side' }).blur();
    await expect.poll(() => page.evaluate((id) => window.wp.data.select('core/block-editor').getBlock(id).attributes.advPadding.top, blockId)).toMatchObject({ base: '20px', mobile: '8px' });
    // Change the saved unit through the trailing Kit menu, then restore pixels.
    const unit = border.locator('.wpek-unit-picker');
    await unit.locator('summary').click();
    await expect(unit.getByRole('button', { name: 'em', exact: true })).toHaveCount(0);
    await unit.getByRole('button', { name: 'wpeunit', exact: true }).click();
    await expect.poll(() => page.evaluate((id) => window.wp.data.select('core/block-editor').getBlock(id).attributes.advBorder.width, blockId)).toMatchObject({ base: '4wpeunit', mobile: '2px' });
    await expect(editorRoot).toHaveCSS('border-top-width', '8px');
    await unit.locator('summary').click();
    await unit.getByRole('button', { name: 'px', exact: true }).click();
    await expect.poll(() => computed(editorRoot)).toEqual(['20px', '4px', 'solid', '10px', '18px']);
    await page.evaluate(() => window.wp.data.dispatch('core/editor').savePost());
    await expect.poll(() => JSON.parse(wp(`eval '$b = parse_blocks(get_post_field("post_content", ${postId})); echo wp_json_encode($b[0]["attrs"]["advPadding"]["top"]);'`))).toMatchObject({ base: '20px', mobile: '8px' });
    await frontend.reload();
    await expect.poll(() => computed(frontRoot)).toEqual(await computed(editorRoot));
    await frontend.setViewportSize({ width: 390, height: 850 });
    await expect(frontRoot).toHaveCSS('padding-top', '8px');
    await expect(frontRoot).toHaveCSS('border-top-width', '2px');
  } finally {
    await frontend.close();
    wp(`post delete ${postId} --force`);
    run('$old = json_decode(base64_decode("' + kitBackup + '"), true); if ($old === null) { delete_option("wpessential_site_kit"); } else { update_option("wpessential_site_kit", $old); } wp_clean_theme_json_cache(); echo "restored";');
  }
});
