import { expect } from '@playwright/test';

async function capture(page, testInfo, locator, name) {
  await expect(locator).toBeVisible();
  await page.mouse.move(1, 1);
  await page.evaluate(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
  await page.evaluate(async () => {
    await document.fonts.ready;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  const options = { animations: 'disabled', caret: 'hide', scale: 'css' };
  let image = await locator.screenshot(options);
  await expect.poll(async () => {
    const next = await locator.screenshot(options);
    const stable = next.equals(image);
    image = next;
    return stable;
  }, { timeout: 8000, intervals: [200, 300] }).toBe(true);
  await testInfo.attach(name, { body: image, contentType: 'image/png' });
  return image;
}

async function setMode(page, mode) {
  await page.evaluate(value => {
    document.body.classList.remove('wpe-mode-light', 'wpe-mode-dark', 'wpe-mode-system');
    document.body.classList.add('wpe-mode-' + value);
  }, mode);
}

export async function compareBuilderStates(page, testInfo, surface, listing, editor) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, mode] of [[1440, 'light'], [390, 'dark']]) {
    await page.setViewportSize({ width, height: 900 });
    const prefix = surface + '-' + width + '-' + mode;
    const snapshot = (locator, state) => capture(page, testInfo, locator, prefix + '-' + state);
    const root = await listing();
    await expect(root).toHaveAttribute('data-wpessential-enhanced', 'ready');
    await setMode(page, mode);
    const settings = page.locator('#wpessential-' + surface + '-table-settings');
    const drawer = page.locator('#wpessential-' + surface + '-table-settings-panel');
    const list = root.locator('.wpe-ui-builder__list').first();
    const initial = await snapshot(list, 'list-before');
    await settings.click();
    const opened = await snapshot(drawer, 'drawer-before');
    const close = drawer.getByRole('button', { name: 'Close', exact: true });
    await close.click();
    await expect(drawer).toBeHidden();
    await settings.click();
    const reopened = await snapshot(drawer, 'drawer-after');
    expect(reopened.equals(opened), prefix + ' drawer changed after reopening').toBe(true);
    await close.click();
    await expect(drawer).toBeHidden();
    const restored = await snapshot(list, 'list-after');
    expect(restored.equals(initial), prefix + ' list changed after closing settings').toBe(true);

    if (surface === 'cpt') {
      const trigger = page.locator('[data-wpe-cptui-import]');
      const dialog = page.locator('dialog.wpe-ui-cptui-import');
      await trigger.click();
      const empty = await snapshot(dialog, 'import-before');
      await dialog.locator('textarea').fill('{"name":"example"}');
      await dialog.getByRole('button', { name: 'Close', exact: true }).click();
      await expect(dialog).toHaveCount(0);
      await trigger.click();
      const fresh = await snapshot(dialog, 'import-after');
      expect(fresh.equals(empty), prefix + ' import dialog retained stale state').toBe(true);
      await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    }

    const workspace = await editor();
    await expect(workspace).toHaveAttribute('data-wpessential-enhanced', 'ready');
    await setMode(page, mode);
    const form = page.locator('#wpessential-' + surface + '-form');
    const heading = form.locator('.wpe-ui-panel__head');
    const toggle = heading.getByRole('switch', { name: 'Wizard mode', exact: true });
    await toggle.uncheck();
    const before = await snapshot(heading, 'editor-before');
    await toggle.check();
    await snapshot(form.locator('.wpe-ui-wizard').first(), 'wizard');
    await toggle.uncheck();
    await expect(form.locator('.wpe-ui-wizard').first()).toBeHidden();
    const after = await snapshot(heading, 'editor-after');
    expect(after.equals(before), prefix + ' editor heading changed after leaving wizard mode').toBe(true);
  }
}
