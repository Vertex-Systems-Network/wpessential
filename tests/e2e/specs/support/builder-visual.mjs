import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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
  testInfo.setTimeout(testInfo.timeout * 2);
  for (const [width, mode, direction] of [[1440, 'light', 'ltr'], [390, 'dark', 'ltr'], [1440, 'light', 'rtl'], [390, 'dark', 'rtl']]) {
    const setDirection = async () => {
      await page.evaluate(dir => {
        document.documentElement.dir = dir;
        document.body.classList.toggle('rtl', dir === 'rtl');
      }, direction);
      await expect(page.locator('html')).toHaveCSS('direction', direction);
    };
    await page.setViewportSize({ width, height: 900 });
    const prefix = [surface, width, mode, direction].join('-');
    const snapshot = (locator, state) => capture(page, testInfo, locator, prefix + '-' + state);
    const root = await listing();
    await expect(root).toHaveAttribute('data-wpessential-enhanced', 'ready');
    // Compare populated lists on both builds with the default visibility restored.
    if (surface === 'taxonomy') {
      await expect(root.locator('#wpessential-taxonomy-table tbody tr[data-wpe-existing]').first()).toBeVisible();
    }
    await setDirection();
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
      const validate = dialog.getByRole('button', { name: 'Validate JSON', exact: true });
      const format = dialog.getByRole('button', { name: 'Format JSON', exact: true });
      await expect(validate).toBeDisabled();
      await expect(format).toBeDisabled();
      await expect(dialog.locator('.wpe-ui-dialog__message')).toContainText('WPEssential');
      const empty = await snapshot(dialog, 'import-before');
      await dialog.locator('textarea').fill('{"name":"example"}');
      await expect(validate).toBeEnabled();
      await expect(format).toBeEnabled();
      await format.click();
      await expect(dialog.locator('textarea')).toHaveValue(JSON.stringify({ name: 'example' }, null, 2));
      await snapshot(dialog, 'import-formatted');
      await dialog.getByRole('button', { name: 'Close', exact: true }).click();
      await expect(dialog).toHaveCount(0);
      await trigger.click();
      const fresh = await snapshot(dialog, 'import-after');
      expect(fresh.equals(empty), prefix + ' import dialog retained stale state').toBe(true);
      await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    }

    const workspace = await editor();
    await expect(workspace).toHaveAttribute('data-wpessential-enhanced', 'ready');
    await setDirection();
    await setMode(page, mode);
    const form = page.locator('#wpessential-' + surface + '-form');
    const heading = form.locator('.wpe-ui-panel__head');
    const toggle = heading.getByRole('switch', { name: 'Wizard mode', exact: true });
    await toggle.uncheck();
    // Exercise the actual sidebar before any historical fixture adjustments.
    const php = page.getByRole('button', { name: 'Export PHP code', exact: true });
    const json = page.getByRole('button', { name: 'Export JSON', exact: true });
    await expect(php).toBeVisible();
    await expect(json).toBeVisible();
    await expect(php).toBeDisabled();
    await expect(json).toBeDisabled();
    const sidebar = json.locator('..');
    await expect(sidebar.getByRole('button', { name: 'Export PHP code', exact: true })).toHaveCount(1);
    const checkLayout = async () => {
      const a = await php.boundingBox();
      const b = await json.boundingBox();
      for (const box of [a, b]) {
        expect(box.x).toBeGreaterThanOrEqual(-1);
        expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
      }
      expect(a.x + a.width <= b.x || b.x + b.width <= a.x ||
        a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true);
    };
    await checkLayout();
    const exportsBefore = await snapshot(sidebar, 'exports-before');
    const before = await snapshot(heading, 'editor-before');
    await toggle.check();
    await snapshot(form.locator('.wpe-ui-wizard').first(), 'wizard');
    await toggle.uncheck();
    await expect(form.locator('.wpe-ui-wizard').first()).toBeHidden();
    const after = await snapshot(heading, 'editor-after');
    await checkLayout();
    const exportsAfter = await snapshot(sidebar, 'exports-after');
    expect(exportsAfter.equals(exportsBefore), prefix + ' export sidebar changed after wizard exit').toBe(true);
    expect(after.equals(before), prefix + ' editor heading changed after leaving wizard mode').toBe(true);
  }
}

// Build only the reference frontend, using the current locked tools. Never modify the plugin under test.
const reference = 'fffb44bc09b8040db8c85e14a812fa795c8d04d7';
const root = fileURLToPath(new URL('../../../../', import.meta.url));

function buildReference(directory) {
  const archive = execFileSync('git', [
    'archive', '--format=tar', reference, 'admin-ui/src', 'config/product/option-contracts',
  ], { cwd: root, maxBuffer: 32 * 1024 * 1024 });
  execFileSync('tar', ['-xf', '-', '-C', directory], { input: archive });
  mkdirSync(path.join(directory, 'tools/admin'), { recursive: true });
  const tool = 'tools/admin/admin-toolchain.mjs';
  copyFileSync(path.join(root, tool), path.join(directory, tool));
  symlinkSync(path.join(root, 'node_modules'), path.join(directory, 'node_modules'), 'dir');
  execFileSync(process.execPath, [tool, 'build'], { cwd: directory });
}

export async function compareHistoricalBuilder(page, testInfo, surface, listing, editor) {
  const directory = mkdtempSync(path.join(tmpdir(), 'wpe-reference-'));
  const resources = /\/assets\/admin\/(main|ui)\.(js|css)(?:\?.*)?$/;
  const loaded = new Set();
  const serveReference = async route => {
    const file = path.basename(new URL(route.request().url()).pathname);
    loaded.add(file);
    await route.fulfill({ path: path.join(directory, 'assets/admin', file) });
  };
  const snapshots = async (version, width, mode) => {
    const images = new Map();
    const save = async (name, locator) => {
      const image = await capture(page, testInfo, locator, [surface, width, mode, version, name].join('-'));
      images.set(name, image);
    };
    const list = await listing();
    await expect(list).toHaveAttribute('data-wpessential-enhanced', 'ready');
    // Compare populated lists on both builds with the default visibility restored.
    if (surface === 'taxonomy') {
      await expect(list.locator('#wpessential-taxonomy-table tbody tr[data-wpe-existing]').first()).toBeVisible();
    }
    await setMode(page, mode);
    await save('list', list.locator('.wpe-ui-builder__list').first());
    await page.locator('#wpessential-' + surface + '-table-settings').click();
    const panel = page.locator('#wpessential-' + surface + '-table-settings-panel');
    await save('settings', panel);
    await panel.getByRole('button', { name: 'Close', exact: true }).click();
    if (surface === 'cpt') {
      await page.locator('[data-wpe-cptui-import]').click();
      const modal = page.locator('dialog.wpe-ui-cptui-import');
      // Help copy now names the native format. Compare the editor itself.
      await modal.locator('.wpe-ui-dialog__message').evaluate(help => {
        help.textContent = 'Paste a CPT UI post type export or one entry from its exported map. Validate and format the JSON here, then preview the mapped fields. Import creates a draft for you to review before publishing.';
      });
      // Compare the enabled toolbar. The current empty state disables both controls.
      await modal.locator('textarea').fill('{"name":"example"}');
      await expect(modal.getByRole('button', { name: 'Validate JSON' })).toBeEnabled();
      // Paint both rounded borders on their own layer. Background tile origins
      // can differ between navigations and change corner antialiasing.
      const editorRegion = modal.locator('.wpe-ui-cptui-json-editor');
      await editorRegion.evaluate(node => { node.style.willChange = 'transform'; });
      await save('json-editor', editorRegion);
      await modal.getByRole('button', { name: 'Close', exact: true }).click();
    }
    const workspace = await editor();
    await expect(workspace).toHaveAttribute('data-wpessential-enhanced', 'ready');
    await setMode(page, mode);
    const form = page.locator('#wpessential-' + surface + '-form');
    // The extra sidebar row precedes the form on narrow screens. Keep its
    // document offset identical so Chromium rasterizes the same tiles.
    if (version === 'candidate') {
      const extra = page.getByRole('button', { name: 'Export JSON', exact: true });
      await expect(extra).toHaveCount(1);
      await extra.evaluate(button => { button.style.display = 'none'; });
    }
    const header = form.locator('.wpe-ui-panel__head');
    const toggle = header.getByRole('switch', { name: 'Wizard mode', exact: true });
    await toggle.uncheck();
    await expect(form.locator('.wpe-ui-wizard').first()).toBeHidden();
    await setMode(page, mode);
    await save('heading', header);
    await save('basics', form.locator('.wpessential-cpt-grid.wpe-ui-field-grid'));
    await toggle.check();
    await save('wizard', form.locator('.wpe-ui-wizard').first());
    await toggle.uncheck();
    return images;
  };
  try {
    buildReference(directory);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const [width, mode] of [[1440, 'light'], [390, 'dark']]) {
      await page.setViewportSize({ width, height: 900 });
      loaded.clear();
      await page.route(resources, serveReference);
      const before = await snapshots(reference.slice(0, 7), width, mode);
      await page.unroute(resources, serveReference);
      expect(loaded.has('main.js')).toBe(true);
      expect(loaded.has('main.css')).toBe(true);
      const after = await snapshots('candidate', width, mode);
      for (const [name, image] of before) {
        if (!after.get(name).equals(image)) {
          const diff = await page.evaluate(async sources => {
            const frames = await Promise.all(sources.map(async source => {
              const img = new Image();
              img.src = 'data:image/png;base64,' + source;
              await img.decode();
              const canvas = document.createElement('canvas');
              canvas.width = img.width;
              canvas.height = img.height;
              const ctx = canvas.getContext('2d');
              ctx.drawImage(img, 0, 0);
              return ctx.getImageData(0, 0, img.width, img.height);
            }));
            const [a, b] = frames;
            const bounds = [a.width, a.height, -1, -1];
            let pixels = 0;
            if (a.width === b.width && a.height === b.height) {
              const left = new Uint32Array(a.data.buffer);
              const right = new Uint32Array(b.data.buffer);
              for (let i = 0; i < left.length; i++) {
                if (left[i] === right[i]) continue;
                const x = i % a.width;
                const y = Math.floor(i / a.width);
                pixels++;
                bounds[0] = Math.min(bounds[0], x);
                bounds[1] = Math.min(bounds[1], y);
                bounds[2] = Math.max(bounds[2], x);
                bounds[3] = Math.max(bounds[3], y);
              }
            }
            return { dimensions: frames.map(frame => [frame.width, frame.height]), pixels, bounds };
          }, [image, after.get(name)].map(frame => frame.toString('base64')));
          console.log('builder-diff', surface, width, name, JSON.stringify(diff));
        }
        expect.soft(after.get(name).equals(image), [surface, width, mode, name, 'differs from', reference].join(' ')).toBe(true);
      }
    }
  } finally {
    await page.unroute(resources, serveReference);
    rmSync(directory, { recursive: true, force: true });
  }
}
