import { changed, expect, fillAll, openAdmin, snapshot, test, wp } from '../support/audit.mjs';
import { clickRowAction } from '../support/row-actions.mjs';

// A fresh key per run: a failed earlier run must not collide with this one.
const RUN = Date.now().toString(36).slice(-4);
const dialog = (page) => page.locator('dialog.wpe-ui-dialog');

// One spec per Free builder: create with every option set, reload, edit, check the site, delete.
for (const builder of [
  {
    module: 'custom-post-types', list: 'wpessential-post-types', editor: 'wpessential-cpt', prefix: 'wpessential-cpt', row: 'data-wpessential-cpt-row',
    add: 'Add New', save: /^(Save custom post type|Activate Custom Post Type)$/, cli: 'post-type', key: `e2e_book_${RUN}`, plural: 'E2E Books', singular: 'E2E Book',
    overrides: { 'wpessential-cpt-locked': '', 'wpessential-cpt-opt-rest_namespace': 'e2e/v1', 'wpessential-cpt-opt-rest_controller': 'wordpress.posts', 'wpessential-cpt-opt-rest_autosave_controller': 'wordpress.autosaves', 'wpessential-cpt-opt-rest_revisions_controller': 'wordpress.revisions', 'wpessential-cpt-opt-late_route_registration': 'true', 'wpessential-cpt-opt-template': 'core/paragraph', 'wpessential-cpt-permalink-pattern': 'e2e-books/%postname%' },
  },
  {
    module: 'taxonomies', list: 'wpessential-taxonomies', editor: 'wpessential-taxonomy', prefix: 'wpessential-taxonomy', row: 'data-wpessential-taxonomy-row',
    add: 'Add New', save: /^(Save taxonomy|Activate Taxonomy)$/, cli: 'taxonomy', key: `e2e_genre_${RUN}`, plural: 'E2E Genres', singular: 'E2E Genre',
    overrides: { 'wpessential-taxonomy-locked': '', 'wpessential-taxonomy-rest-namespace': 'e2e/v1', 'wpessential-taxonomy-object-types-extra': '', 'wpessential-taxonomy-cptui-source': null },
  },
]) {
  test(`${builder.module}: create, reload, edit, front end, delete`, async ({ page, audit, anon }) => {
    const form = page.locator(`#${builder.prefix}-form`);
    const row = page.locator(`tr[${builder.row}]`).filter({ hasText: builder.key });
    const pageErrors = [];
    const bootTrace = [];
    const discoveryTrace = [];
    page.on('pageerror', (error) => pageErrors.push(error.stack || error.message));
    page.on('console', (message) => {
      if (message.text().startsWith('[wpe-taxonomy-boot]')) bootTrace.push(message.text());
      if (message.text().startsWith('[wpe-taxonomy-discovery]')) discoveryTrace.push(message.text());
    });
    let entered = {};
    // Saving answers with a status line; a blocked save lists its reasons in the validation report.
    const save = async (done) => {
      await page.getByRole('button', { name: builder.save }).click();
      if (String(done).includes('created')) {
        await page.waitForURL(new RegExp(`page=${builder.list}(?:&|$)`));
        await expect(row).toBeVisible();
        await expect(row).toContainText(builder.plural);
        return;
      }
      await expect(page.locator('#wpbody-content').getByText(/(created|updated)\.|Validation blocked/).first()).toBeVisible();
      expect(await page.locator('#wpbody-content').getByText(/^blocked:/).allInnerTexts(), 'validation report').toEqual([]);
      await expect(page.locator('#wpbody-content').getByText(done).first()).toBeVisible();
    };

    await audit(builder.module, 'create with every option set', async () => {
      if (builder.cli === 'taxonomy') {
        await page.addInitScript(() => window.localStorage.setItem('wpe.debug.taxonomy', '1'));
      }
      await openAdmin(page, builder.list);
      await page.locator('.wpe-ui-page-title-row').getByRole('link', { name: builder.add, exact: true }).click();
      await expect(page.locator('#toplevel_page_wpessential')).toHaveClass(/wp-has-current-submenu/);
      await expect(page.locator('#toplevel_page_wpessential .wp-submenu li.current a')).toHaveAttribute('href', new RegExp(`page=${builder.list}`));
      const root = page.locator(builder.cli === 'post-type' ? '#wpessential-admin-root' : '#wpessential-taxonomy-root');
      try {
        await expect(root).toHaveAttribute('data-wpessential-enhanced', 'ready');
      } catch (error) {
        if (builder.cli !== 'taxonomy') throw error;
        throw new Error(`${error.message}; browser errors: ${pageErrors.join(' | ') || 'none'}; boot trace: ${bootTrace.slice(-8).join(' → ') || 'none'}; discovery trace: ${discoveryTrace.join(' → ') || 'none'}`);
      }
      await page.getByRole('radio', { name: 'Expert', exact: true }).click();
      await expect(page.getByRole('radio', { name: 'Expert', exact: true })).toBeChecked();
      await fillAll(form, {
        [`${builder.prefix}-name`]: builder.plural,
        [`${builder.prefix}-singular`]: builder.singular,
        [`${builder.prefix}-key`]: builder.key,
        'Wizard mode': null,
        ...builder.overrides,
      });
      await expect(page.getByRole('radio', { name: 'Expert', exact: true })).toBeChecked();
      if (builder.cli === 'post-type') {
        for (const [id, value] of Object.entries(builder.overrides).filter(([id]) => /rest_controller|rest_autosave_controller|rest_revisions_controller|late_route_registration/.test(id))) {
          const field = form.locator('#' + id);
          await field.evaluate((select, next) => {
            select.value = next;
            select.dispatchEvent(new Event('input', { bubbles: true }));
            select.dispatchEvent(new Event('change', { bubbles: true }));
          }, value);
          await expect(field).toHaveValue(value);
        }
      }
      entered = await snapshot(form);
      await save(/created\./);
    });

    await audit(builder.module, 'every value survives a reload', async () => {
      await openAdmin(page, builder.list);
      await clickRowAction(row, 'Edit');
      // The editor loads the definition after the click; read it only once it is filled in.
      await expect(page.locator(builder.cli === 'post-type' ? '#wpessential-admin-root' : '#wpessential-taxonomy-root')).toHaveAttribute('data-wpessential-enhanced', 'ready');
      await expect(page.locator(`#${builder.prefix}-name`)).toHaveValue(builder.plural);
      await expect(form.locator('.wpe-ui-builder-workspace__revision').filter({ hasText: 'Created:' })).toContainText('Updated:');
      await page.getByRole('radio', { name: 'Expert', exact: true }).click();
      expect(changed(entered, await snapshot(form), /-(id|revision|key)|-level-(essential|expert)$/)).toEqual([]);
    });

    await audit(builder.module, 'export saved registration as PHP', async () => {
      await page.getByRole('button', { name: 'Export JSON', exact: true }).click();
      const jsonDialog = page.getByRole('dialog', { name: 'Export JSON' });
      await expect(jsonDialog).toBeVisible();
      const source = await jsonDialog.getByLabel('JSON preview').textContent();
      const registration = JSON.parse(source);
      expect(registration.schemaVersion).toBe(1);
      expect(registration.key).toBe(builder.key);
      expect(registration.kind).toBe(builder.cli === 'taxonomy' ? 'taxonomy' : 'post_type');
      expect(registration.revision).toBeGreaterThan(0);
      expect(registration.arguments).toBeTruthy();
      expect(registration).not.toHaveProperty('code');
      if (builder.cli === 'taxonomy') expect(Array.isArray(registration.objectTypes)).toBe(true);
      const download = jsonDialog.getByRole('link', { name: 'Download JSON' });
      expect(await download.evaluate(link => fetch(link.href).then(response => response.text()))).toBe(source);
      await jsonDialog.getByRole('button', { name: 'Send via email' }).click();
      const jsonMail = jsonDialog.getByRole('form', { name: 'Email JSON export' });
      await jsonMail.getByLabel('Recipient email').fill('qa@example.invalid');
      const endpoint = '**/admin-ajax.php*';
      let captured;
      const intercept = async route => {
        const body = new URLSearchParams(route.request().postData() ?? '');
        if (!body.get('type')?.endsWith('.email_php')) return route.fallback();
        captured = { type: body.get('type'), ...JSON.parse(body.get('payload_json')) };
        await route.fulfill({ json: { success: true, data: { sent: true } } });
      };
      await page.route(endpoint, intercept);
      try {
        await jsonMail.getByRole('button', { name: 'Send email' }).click();
        await expect(jsonMail.getByRole('status')).toContainText('Email accepted');
        expect(captured).toMatchObject({
          type: builder.cli === 'taxonomy' ? 'taxonomy.email_php' : 'cpt.email_php',
          recipient: 'qa@example.invalid', format: 'json', expected_revision: registration.revision,
        });
      } finally { await page.unroute(endpoint, intercept); }
      await jsonDialog.getByRole('button', { name: 'Close', exact: true }).click();
      await page.getByRole('button', { name: 'Export PHP code' }).click();
      const exported = page.getByRole('dialog', { name: 'Export PHP code' });
      await expect(exported).toBeVisible();
      const code = await exported.getByLabel('PHP registration code', { exact: true }).inputValue();
      const highlighted = exported.getByLabel('Highlighted PHP registration code');
      await expect(highlighted).toBeVisible();
      expect(await highlighted.textContent()).toBe(code);
      await expect(highlighted.locator('.wpe-ui-builder-export__token--function').first()).toBeVisible();
      await exported.getByRole('button', { name: 'Plain text' }).click();
      await expect(exported.getByLabel('PHP registration code', { exact: true })).toBeVisible();
      await exported.getByRole('button', { name: 'Plain text' }).click();
      await exported.getByRole('button', { name: 'Send via email' }).click();
      const email = exported.getByRole('form', { name: 'Email PHP export' });
      await expect(email.getByLabel('Recipient email')).toBeVisible();
      await expect(email.getByLabel('Subject')).toHaveValue('WPEssential PHP registration export');
      await expect(email.getByRole('button', { name: 'Send email' })).toBeVisible();
      expect(code).toContain(builder.cli === 'taxonomy' ? 'register_taxonomy(' : 'register_post_type(');
      expect(code).toContain(builder.key);
      if (builder.cli === 'post-type') {
        expect(code).toContain('WP_REST_Posts_Controller');
        expect(code).toContain('WP_REST_Autosaves_Controller');
        expect(code).toContain('WP_REST_Revisions_Controller');
        expect(code).not.toContain('_wpe_post_type_rest_providers');
      }
      expect(code).toContain("add_action( 'init'");
      await expect(exported.getByRole('button', { name: 'Copy code' })).toBeVisible();
      await exported.getByRole('button', { name: 'Close' }).click();
      await expect(exported).toHaveCount(0);
    });

    await audit(builder.module, 'edit and save again', async () => {
      await page.locator(`#${builder.prefix}-name`).fill(`${builder.plural} Edited`);
      if (builder.cli === 'post-type') {
        await expect(page.locator('#wpessential-cpt-key')).toHaveValue(builder.key);
      }
      await save(/updated\./);
      await openAdmin(page, builder.list);
      await expect(row).toContainText(`${builder.plural} Edited`);
    });

    await audit(builder.module, 'revision authors, preview, compare and restore', async () => {
      await clickRowAction(row, 'Edit');
      await expect(page.locator('#' + builder.prefix + '-name')).toHaveValue(builder.plural + ' Edited');
      await expect(form.locator('.wpe-ui-builder-workspace__revision').filter({ hasText: 'Created:' })).toContainText(/By: .+ \(#\d+\)/);
      await page.getByRole('button', { name: 'Revision history', exact: true }).click();
      const history = page.getByRole('dialog', { name: 'Revision history' });
      await expect(history.getByRole('button', { name: 'View revision 2', exact: true })).toBeVisible();
      await history.getByRole('button', { name: 'View revision 1', exact: true }).click();
      await expect(history.getByRole('heading', { name: 'Selected revision 1' })).toBeVisible();
      await expect(history.getByRole('heading', { name: 'Current revision 2' })).toBeVisible();
      await expect(history.getByText(/Changed settings:/)).toBeVisible();
      const difference = history.locator('.wpe-ui-builder-history__diff-row').filter({ hasText: 'name — Changed' }).first();
      await expect(difference.locator('.wpe-ui-builder-history__old')).toContainText(builder.plural);
      await expect(difference.locator('.wpe-ui-builder-history__new')).toContainText(builder.plural + ' Edited');
      page.once('dialog', confirmation => confirmation.accept());
      await Promise.all([
        page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
        history.getByRole('button', { name: 'Restore these settings' }).click(),
      ]);
      await openAdmin(page, builder.list);
      await clickRowAction(row, 'Edit');
      await expect(page.locator('#' + builder.prefix + '-name')).toHaveValue(builder.plural);
      await expect(form.locator('.wpe-ui-builder-workspace__revision').filter({ hasText: 'Revision: 3' })).toBeVisible();
      await page.getByRole('button', { name: 'Revision history', exact: true }).click();
      await expect(page.getByRole('dialog', { name: 'Revision history' }).getByRole('button', { name: 'View revision 3', exact: true })).toBeVisible();
      await page.getByRole('dialog', { name: 'Revision history' }).getByRole('button', { name: 'Close', exact: true }).click();
      await openAdmin(page, builder.list);
    });

    await audit(builder.module, 'activate', async () => {
      await clickRowAction(row, 'Activate');
      await expect(row.getByRole('button', { name: 'Deactivate' })).toBeVisible();
    });

    await audit(builder.module, 'registered in WordPress after publish (REST)', async () => {
      expect(wp(`${builder.cli} get ${builder.key} --field=name`).trim()).toBe(builder.key);
      if (builder.cli === 'post-type') {
        const restPolicy = JSON.parse(wp(`eval 'echo wp_json_encode( array_intersect_key( (array) get_post_type_object("${builder.key}"), array_flip(["rest_controller_class", "autosave_rest_controller_class", "revisions_rest_controller_class", "late_route_registration"]) ) );'`).trim());
        expect(restPolicy).toEqual({ rest_controller_class: 'WP_REST_Posts_Controller', autosave_rest_controller_class: 'WP_REST_Autosaves_Controller', revisions_rest_controller_class: 'WP_REST_Revisions_Controller', late_route_registration: true });
      }
      expect((await anon.get(`/?${builder.cli === 'taxonomy' ? 'taxonomy' : 'post_type'}=${builder.key}`)).status()).toBeLessThan(500);
    });

    await audit(builder.module, 'deactivate, trash and delete permanently', async () => {
      await openAdmin(page, builder.list);
      await clickRowAction(row, 'Deactivate');
      await expect(row.getByRole('button', { name: 'Activate' })).toBeVisible();
      await clickRowAction(row, 'Trash');
      await dialog(page).getByRole('button', { name: 'Move to Trash' }).click();
      await page.locator('.wpe-ui-views').getByRole('link', { name: /^Trash/ }).click();
      await clickRowAction(row, 'Delete permanently');
      await dialog(page).getByRole('button', { name: 'Delete permanently' }).click();
      await expect(row).toHaveCount(0);
      await openAdmin(page, builder.list);
      await expect(row).toHaveCount(0);
    });
  });
}

test('CPT UI JSON preview and create-only draft import', async ({ page, audit }) => {
  const key = `e2e_import_${RUN}`;
  const source = { name: key, label: 'Imported Books', singular_label: 'Imported Book', public: 'true', supports: ['title', 'editor'], rewrite: 'true', rewrite_slug: 'import-books', rest_controller_class: 'WP_REST_Posts_Controller', unsupported_note: 'review' };
  await audit('custom-post-types', 'CPT UI safe preview and draft import', async () => {
    await openAdmin(page, 'wpessential-post-types');
    await page.getByRole('button', { name: 'Import CPT UI JSON' }).click();
    const panel = page.getByRole('dialog', { name: 'Import a Custom Post Type from CPT UI JSON' });
    const input = panel.getByLabel('CPT UI JSON source');
    await input.fill(JSON.stringify({ ...source, register_meta_box_cb: 'unsafe_callback' }));
    await panel.getByRole('button', { name: 'Preview import' }).click();
    await expect(panel.getByRole('status')).toContainText('Import blocked');
    await expect(panel.getByLabel('Import preview report')).toContainText('not importable');
    await expect(panel.getByRole('button', { name: 'Create draft' })).toBeDisabled();
    await input.fill(JSON.stringify({ [key]: source }));
    await panel.getByRole('button', { name: 'Preview import' }).click();
    await expect(panel.getByRole('status')).toContainText('Preview valid');
    await expect(panel.getByLabel('Import preview report')).toContainText('unsupported_note');
    await expect(panel.getByLabel('Import preview report')).toContainText('wordpress.posts');
    page.once('dialog', confirmation => confirmation.accept());
    await panel.getByRole('button', { name: 'Create draft' }).click();
    await expect(page.locator('#wpessential-cpt-name')).toHaveValue('Imported Books');
    await expect(page.locator('#wpessential-cpt-status')).toHaveValue('draft');
    await openAdmin(page, 'wpessential-post-types');
    const row = page.locator('tr[data-wpessential-cpt-row]').filter({ hasText: key });
    await expect(row.getByRole('button', { name: 'Publish' })).toBeVisible();
    await clickRowAction(row, 'Trash');
    await dialog(page).getByRole('button', { name: 'Move to Trash' }).click();
    await page.locator('.wpe-ui-views').getByRole('link', { name: /^Trash/ }).click();
    await clickRowAction(row, 'Delete permanently');
    await dialog(page).getByRole('button', { name: 'Delete permanently' }).click();
    await expect(row).toHaveCount(0);
  });
});
