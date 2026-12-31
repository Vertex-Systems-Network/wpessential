import AxeBuilder from '@axe-core/playwright';
import { BASE, expect, notBuilt, openAdmin, test, wp } from '../support/audit.mjs';

// Must match frameworks/Platform/Admin/Core/ModuleCatalog.php.
const MODULES = [
  'custom-post-types', 'taxonomies', 'custom-fields', 'relations', 'custom-tables', 'status', 'query',
  'admin-columns', 'admin-menu', 'dashboard-widgets', 'settings', 'roles', 'profiles', 'membership',
  'dashboard', 'listings', 'site-kit', 'custom-code', 'builder-widgets', 'pro-elements', 'forms-workflows',
  'notifications', 'emails', 'chat', 'cron', 'import-export', 'reset', 'rest-api', 'coming-soon', 'backup', 'media',
  'protector', 'connections', 'ai-connect',
];

const toggle = (page) => page.locator('.wpe-ui-module-head__actions .wpe-ui-toggle[role="switch"]');

async function expectManagedOnly(page) {
  await expect(page.locator('[data-wpe-custom-code-list-panel]')).toBeVisible();
  await expect(page.locator('.wpe-custom-code-legacy, [data-wpe-legacy-import], #wpe-sk-snippets')).toHaveCount(0);
}

async function setModule(page, id, on) {
  await openAdmin(page, `wpessential-module-${id}`);
  if ((await toggle(page).getAttribute('aria-checked')) !== String(on)) {
    await toggle(page).click();
    await expect(toggle(page)).toHaveAttribute('aria-checked', String(on));
  }
  // The switch works in place; the stored state is what a fresh request renders.
  await openAdmin(page, `wpessential-module-${id}`);
  await expect(toggle(page)).toHaveAttribute('aria-checked', String(on));
}

// Resolve the actual section from the canonical control, regardless of active theme.
async function expandCustomizerControl(page, key, autofocus = false) {
  const id = 'wpessential_site_kit[values][' + key + ']';
  await page.waitForFunction((id) => {
    const api = window.wp?.customize;
    const control = api?.control?.(id);
    return Boolean(control && api.section(control.section()));
  }, id);
  await page.evaluate(({ id, autofocus }) => {
    const api = window.wp.customize;
    const section = api.control(id).section();
    if (autofocus) {
      // Retain the native autofocus target when the cross-screen alert reloads.
      const url = new URL(window.location.href);
      url.searchParams.set('autofocus[section]', section);
      window.history.replaceState(window.history.state, '', url);
    }
    api.section(section).expand();
  }, { id, autofocus });
}

async function openCustomizerSection(page, key) {
  const response = await page.goto(BASE + '/wp-admin/customize.php', { waitUntil: 'load' });
  expect(response?.status()).toBe(200);
  await expect(page.locator('#customize-controls')).toBeVisible();
  await expandCustomizerControl(page, key, true);
}

test('Modules screen lists every catalog module', async ({ page, audit }) => {
  await audit('Modules', 'list shows every module', async () => {
    await openAdmin(page, 'wpessential-modules');
    await expect(page.locator('[data-wpe-module]')).toHaveCount(MODULES.length);
    for (const id of MODULES) {
      await expect(page.locator(`a[href*="page=wpessential-module-${id}"]`).first()).toBeVisible();
    }
  });
  await audit('Modules', 'edition and state filters', async () => {
    for (const name of ['Free', 'Premium', 'Active', 'Inactive', 'All']) {
      await page.getByRole('button', { name, exact: true }).click();
    }
    await expect(page.locator('[data-wpe-module]:visible')).toHaveCount(MODULES.length);
  });
});

for (const id of MODULES) {
  test(`module ${id}: page, switch and builder`, async ({ page, audit }) => {
    let locked = false;
    let builder = false;
    let restoreOff = false;

    await audit(id, 'module page opens', async () => {
      await openAdmin(page, `wpessential-module-${id}`);
      locked = (await page.locator('.wpe-ui-module-head__actions .wpe-ui-toggle--locked').count()) > 0;
      builder = (await page.getByRole('link', { name: 'Open builder' }).count()) > 0;
      const pill = (await page.locator('.wpe-ui-module-head__copy').innerText()).match(/Status:\s*(.+)/)?.[1] ?? '';
      if (/Coming soon|Under development/.test(pill)) {
        notBuilt(id, 'product runtime', `Stage tag on the module page: ${pill.trim()}`);
      }
    });

    if (locked) {
      notBuilt(id, 'switch on / off', 'Locked: needs WPEssential Pro with an active licence or trial.');
      return;
    }

    await audit(id, 'switch off then on', async () => {
      await openAdmin(page, `wpessential-module-${id}`);
      // Leave the module as found: opt-in modules such as coming-soon change what visitors see.
      const wasOn = (await toggle(page).getAttribute('aria-checked')) === 'true';
      await setModule(page, id, false);
      await expect(page.getByRole('link', { name: 'Open builder' })).toHaveCount(0);
      await setModule(page, id, true);
      restoreOff = !wasOn;
    });

    if (builder) {
      await audit(id, 'Open builder', async () => {
        await openAdmin(page, `wpessential-module-${id}`);
        await page.getByRole('link', { name: 'Open builder' }).click();
        await expect(page).toHaveURL(new RegExp(`${BASE}/wp-admin/admin\\.php\\?page=wpessential-`));
        await openAdmin(page, new URL(page.url()).searchParams.get('page'));
      });
    }

    if (restoreOff) {
      await setModule(page, id, false);
    }
  });
}

test('Site Tools Kit: shared custom colours edit light and dark values in their tabs', async ({ page, audit }) => {
  await openAdmin(page, 'wpessential-module-site-kit');
  const wasOn = (await toggle(page).getAttribute('aria-checked')) === 'true';
  if (!wasOn) await setModule(page, 'site-kit', true);
  const slug = 'wp5-e2e-brand';
  const openColours = () => openAdmin(page, 'wpessential-site-kit&group=colors');
  const panel = () => page.locator('#wpe-sk-colors');
  const field = () => panel().locator('.wpec--colour_tokens');
  const save = async () => {
    const navigation = page.waitForEvent('load');
    await panel().getByRole('button', { name: 'Save changes', exact: true }).click();
    await navigation;
    await expect(field().getByRole('button', { name: 'Add custom colour' })).toBeVisible();
  };
  try {
    await audit('site-kit', 'create a custom colour in Colours and edit its dark value in Dark mode', async () => {
      await openColours();
      await field().getByRole('button', { name: 'Add custom colour' }).click();
      const added = field().getByRole('group', { name: /^Custom colour [0-9]+$/ }).last();
      await added.getByRole('textbox', { name: 'Label', exact: true }).fill('WP5 E2E brand');
      await added.getByRole('textbox', { name: 'Colour', exact: true }).fill('#3458c9');
      await expect(added.getByRole('textbox', { name: 'Stable slug' })).toHaveCount(0);
      await expect(added.getByRole('button', { name: 'Light', exact: true })).toHaveCount(0);
      await expect(added.getByRole('button', { name: 'Dark', exact: true })).toHaveCount(0);
      await save();
      const stored = field().locator('.wpec__value');
      await expect(stored).toHaveValue(/wpe-custom-wp5-e2e-brand/);
      await expect(stored).toHaveValue(/#3458c9/);

      await openAdmin(page, 'wpessential-site-kit&group=dark');
      const darkPanel = () => page.locator('#wpe-sk-dark');
      const darkField = () => darkPanel().locator('.wpec--colour_tokens');
      const darkSave = async () => {
        const navigation = page.waitForEvent('load');
        await darkPanel().getByRole('button', { name: 'Save changes', exact: true }).click();
        await navigation;
        await expect(darkField().getByRole('button', { name: 'Add custom colour' })).toBeVisible();
      };
      const darkRows = darkField().getByRole('group', { name: /^Custom colour [0-9]+$/ });
      await expect(darkRows).toHaveCount(1);
      await darkRows.first().getByRole('textbox', { name: 'Colour', exact: true }).fill('#99aaff');
      await darkSave();
      await expect(darkField().locator('.wpec__value')).toHaveValue(/#99aaff/);

      await openColours();
      const rows = field().getByRole('group', { name: /^Custom colour [0-9]+$/ });
      await expect(rows).toHaveCount(1);
      await rows.first().getByRole('textbox', { name: 'Colour', exact: true }).fill('#123456');
      await rows.first().getByRole('textbox', { name: 'Colour', exact: true }).blur();
      await save();
      await expect(stored).toHaveValue(/#123456/);
      await expect(stored).toHaveValue(/#99aaff/);
      const frontend = await page.context().newPage();
      try {
        await frontend.goto(BASE + '/', { waitUntil: 'load' });
        const token = '--wp--preset--color--wpe-custom-' + slug;
        const read = () => frontend.evaluate((key) => getComputedStyle(document.documentElement).getPropertyValue(key).trim().toLowerCase(), token);
        await frontend.evaluate(() => document.documentElement.setAttribute('data-wpe-scheme', 'light'));
        await expect.poll(read).toBe('#123456');
        await frontend.evaluate(() => document.documentElement.setAttribute('data-wpe-scheme', 'dark'));
        await expect.poll(read).toBe('#99aaff');
      } finally {
        await frontend.close();
      }
    });
  } finally {
    await openColours();
    const rows = field().getByRole('group', { name: /^Custom colour [0-9]+$/ });
    const index = await rows.evaluateAll((items, key) => items.findIndex((el) => el.querySelector('input[aria-label="Label"]')?.value === key), 'WP5 E2E brand');
    if (index >= 0) {
      await rows.nth(index).getByRole('button', { name: /^Remove custom colour/ }).click();
      await save();
      await expect(field().locator('.wpec__value')).not.toHaveValue(/wpe-custom-wp5-e2e-brand/);
    }
    if (!wasOn) await setModule(page, 'site-kit', false);
  }
});

test('Site Tools Kit: shared Gutenberg and Elementor token references', async ({ page, audit }) => {
  await openAdmin(page, 'wpessential-module-site-kit');
  const wasOn = (await toggle(page).getAttribute('aria-checked')) === 'true';
  if (!wasOn) await setModule(page, 'site-kit', true);
  try {
    await audit('site-kit', 'registered blocks and widgets inherit global token slugs', async () => {
      // Seed and restore in normal CLI context. Inspect in admin context because Elementor strips
      // options on frontend requests; skip WooCommerce only there to avoid its CLI admin-menu fatal.
      const run = (code, admin = false) => wp(`${admin ? '--context=admin --skip-plugins=woocommerce ' : ''}--user=admin eval 'eval(base64_decode("${Buffer.from(code).toString('base64')}"));'`).trim().split('\n').at(-1);
      const backup = run('echo base64_encode(wp_json_encode(get_option("wpessential_site_kit", null)));');
      try {
        run(`
          $store = new \\WPEssential\\Modules\\SiteKit\\SiteKitStore();
          $store->update([
            "custom_colours" => ["tokens" => [["name" => "E2E brand", "slug" => "e2e-kit-brand", "color" => "#123456", "dark" => "#abcdef"]]],
            "custom_typography" => ["tokens" => [["name" => "E2E display", "slug" => "e2e-kit-display", "typography" => ["size" => ["desktop" => ["size" => 48, "unit" => "px"]], "weight" => "700"]]]],
          ]);
          echo "seeded";
        `);
        const result = JSON.parse(run(`
          if (!is_admin()) { throw new \\RuntimeException("Expected admin context for Elementor editor metadata"); }
          $type = \\WP_Block_Type_Registry::get_instance()->get_registered("wpessential/heading");
          if (!$type) { throw new \\RuntimeException("Missing heading block"); }
          $attrs = ["anchor" => "wp5-e2e-heading", "text" => "Token heading", "titleTypography" => ["preset" => "wpe-custom-e2e-kit-display", "weight" => "600"], "titleColor" => ["normal" => "wpe-custom-e2e-kit-brand"]];
          $html = do_blocks("<!-- wp:wpessential/heading " . wp_json_encode($attrs) . " /-->");
          $widgets = \\Elementor\\Plugin::instance()->widgets_manager->get_widget_types();
          $widget = $widgets["wpe-heading"] ?? null;
          if (!$widget) { throw new \\RuntimeException("Missing Elementor heading widget"); }
          // Elementor separates optimized style controls from the bulk controls list.
          $preset = $widget->get_controls("titleTypography_wpe_preset") ?? [];
          $colour = $widget->get_controls("titleColor_wpe_global") ?? [];
          echo wp_json_encode([
            "blockSize" => str_contains($html, "font-size:var(--wpe-typography-wpe-custom-e2e-kit-display-font-size,inherit)"),
            "blockWeight" => str_contains($html, "font-weight:600"),
            "blockColour" => str_contains($html, "color:var(--wp--preset--color--wpe-custom-e2e-kit-brand)"),
            "typography" => isset($preset["options"]["wpe-custom-e2e-kit-display"]) && str_contains($preset["selectors_dictionary"]["wpe-custom-e2e-kit-display"] ?? "", "var(--wpe-typography-wpe-custom-e2e-kit-display-font-size"),
            "colour" => isset($colour["options"]["wpe-custom-e2e-kit-brand"]),
            "premium" => \\WPEssential\\Modules\\SiteKit\\SiteKitElementor::enabled(),
          ]);
        `, true));
        expect(result, JSON.stringify(result)).toEqual({
          blockSize: true, blockWeight: true, blockColour: true, typography: true, colour: true,
          premium: process.env.WPE_E2E_PRO === '1',
        });
      } finally {
        run(`
          $old = json_decode(base64_decode("${backup}"), true);
          if ($old === null) { delete_option("wpessential_site_kit"); } else { update_option("wpessential_site_kit", $old); }
          wp_clean_theme_json_cache();
          echo "restored";
        `);
      }
    });
  } finally {
    if (!wasOn) await setModule(page, 'site-kit', false);
  }
});

test('Site Tools Kit: global styling defaults render on frontend', async ({ page, audit }) => {
  await openAdmin(page, 'wpessential-module-site-kit');
  const wasOn = (await toggle(page).getAttribute('aria-checked')) === 'true';
  if (!wasOn) await setModule(page, 'site-kit', true);
  const run = (code) => wp(`--user=admin eval 'eval(base64_decode("${Buffer.from(code).toString('base64')}"));'`).trim().split('\n').at(-1);
  let postId = 0;
  let backup = '';
  try {
    await audit('site-kit', 'computed image, form, link, button and shadow styling', async () => {
      backup = run('echo base64_encode(wp_json_encode(get_option("wpessential_site_kit", null)));');
      postId = Number(run(`
        $store = new \\WPEssential\\Modules\\SiteKit\\SiteKitStore();
        $store->update([
          'btn_variant_primary_bg' => '#123456', 'btn_variant_primary_text' => '#ffffff',
          'btn_padding' => ['desktop' => ['top' => 10, 'right' => 20, 'bottom' => 10, 'left' => 20, 'unit' => 'px'], 'mobile' => ['top' => 8, 'right' => 12, 'bottom' => 8, 'left' => 12, 'unit' => 'px']],
          'custom_colours' => ['tokens' => [['name' => 'E2E local', 'slug' => 'wp6-local', 'color' => '#fedcba']]],
          'btn_scale_sm_height' => ['desktop' => ['size' => 40, 'unit' => 'px'], 'mobile' => ['size' => 32, 'unit' => 'px']],
          'image_radius' => ['desktop' => ['size' => 9, 'unit' => 'px']],
          'field_placeholder' => '#345678', 'link_decoration_style' => 'dotted',
          'custom_shadows' => ['tokens' => [['name' => 'E2E card', 'slug' => 'wp6-card', 'shadow' => ['x' => 4, 'y' => 8, 'blur' => 16, 'spread' => -2, 'color' => '#123456']]]],
        ]);
        $content = '<!-- wp:wpessential/button ' . wp_json_encode(['text' => 'WP6 button', 'variant' => 'primary', 'size' => 'sm', 'url' => '#wp6']) . ' /-->';
        $content .= '<!-- wp:wpessential/button ' . wp_json_encode(['text' => 'WP6 local override', 'variant' => 'primary', 'size' => 'sm', 'url' => '#wp6', 'textColor' => ['normal' => 'wpe-custom-wp6-local'], 'shadow' => ['preset' => 'wpe-custom-wp6-card']]) . ' /-->';
        $content .= '<!-- wp:html --><div class="entry-content" id="wp6-fixture"><figure class="wp-block-image"><img alt="Test" width="20" height="20" src="' . esc_url( includes_url('images/blank.gif') ) . '"></figure><form><label for="wp6-input">Field</label><input id="wp6-input" type="text" placeholder="Example"></form><a id="wp6-link" href="#wp6">Example link</a></div><!-- /wp:html -->';
        $id = wp_insert_post(['post_title' => 'WP6 style audit', 'post_type' => 'page', 'post_status' => 'publish', 'post_content' => $content], true);
        if (is_wp_error($id)) { throw new \\RuntimeException($id->get_error_message()); }
        echo $id;
      `));
      expect(postId).toBeGreaterThan(0);
      const frontend = await page.context().newPage();
      try {
        await frontend.setViewportSize({ width: 1280, height: 900 });
        await frontend.goto(BASE + '/?page_id=' + postId, { waitUntil: 'load' });
        const button = frontend.locator('.wpe-button__link').filter({ hasText: 'WP6 button' });
        await expect(button).toHaveCSS('background-color', 'rgb(18, 52, 86)');
        await expect(button).toHaveCSS('min-height', '40px');
        await expect(button).toHaveCSS('padding', '10px 20px');
        const local = frontend.locator('.wpe-button__link').filter({ hasText: 'WP6 local override' });
        await expect(local).toHaveCSS('color', 'rgb(254, 220, 186)');
        await expect(local).toHaveCSS('box-shadow', 'rgb(18, 52, 86) 4px 8px 16px -2px');
        await expect(frontend.locator('#wp6-fixture img')).toHaveCSS('border-radius', '9px');
        await expect(frontend.locator('#wp6-link')).toHaveCSS('text-decoration-style', 'dotted');
        expect(await frontend.locator('#wp6-input').evaluate((el) => getComputedStyle(el, '::placeholder').color)).toBe('rgb(52, 86, 120)');
        const shadow = await frontend.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--wp--preset--shadow--wpe-custom-wp6-card').trim());
        expect(shadow).toBe('4px 8px 16px -2px #123456');
        run('$kit = get_option("wpessential_site_kit", []); unset($kit["values"]["btn_padding"]); update_option("wpessential_site_kit", $kit); echo "padding fallback";');
        await frontend.reload({ waitUntil: 'load' });
        await expect(button).toHaveCSS('padding', '0px 22px');
        await frontend.setViewportSize({ width: 390, height: 844 });
        await expect(button).toHaveCSS('min-height', '32px');
      } finally {
        await frontend.close();
      }
    });
  } finally {
    if (backup) {
      run(`
        if (${postId || 0} > 0) { wp_delete_post(${postId || 0}, true); }
        $old = json_decode(base64_decode("${backup}"), true);
        if ($old === null) { delete_option('wpessential_site_kit'); } else { update_option('wpessential_site_kit', $old); }
        wp_clean_theme_json_cache();
        echo 'restored';
      `);
    }
    if (!wasOn) await setModule(page, 'site-kit', false);
  }
});

test('Site Tools Kit: named shadow admin lifecycle and Elementor picker', async ({ page, audit }) => {
  await openAdmin(page, 'wpessential-module-site-kit');
  const wasOn = (await toggle(page).getAttribute('aria-checked')) === 'true';
  if (!wasOn) await setModule(page, 'site-kit', true);
  const run = (code, admin = false) => wp(`${admin ? '--context=admin --skip-plugins=woocommerce ' : ''}--user=admin eval 'eval(base64_decode("${Buffer.from(code).toString('base64')}"));'`).trim().split('\n').at(-1);
  const backup = run('echo base64_encode(wp_json_encode(get_option("wpessential_site_kit", null)));');
  const panel = () => page.locator('#wpe-sk-shadows');
  const field = () => panel().locator('.wpec--shadow_tokens');
  const save = async () => {
    const nav = page.waitForEvent('load');
    await panel().getByRole('button', { name: 'Save changes', exact: true }).click();
    await nav;
    await expect(field().getByRole('button', { name: 'Add custom shadow' })).toBeVisible();
  };
  try {
    await audit('site-kit', 'named shadow save, registered Elementor picker and remove', async () => {
      await openAdmin(page, 'wpessential-site-kit&group=shadows');
      await field().getByRole('button', { name: 'Add custom shadow' }).click();
      const row = field().getByRole('group', { name: /^Custom shadow [0-9]+$/ }).last();
      await row.getByRole('textbox', { name: 'Name', exact: true }).fill('E2E shadow');
      await row.getByRole('textbox', { name: 'Stable slug' }).fill('wp6-admin-shadow');
      await row.getByRole('button', { name: 'Edit Shadow', exact: true }).click();
      await row.getByRole('textbox', { name: 'Colour', exact: true }).fill('#123456');
      await row.getByRole('textbox', { name: 'Colour', exact: true }).blur();
      await save();
      await expect(field().locator('.wpec__value')).toHaveValue(/wpe-custom-wp6-admin-shadow/);
      const found = run(`
        if (!is_admin()) { throw new \\RuntimeException("Expected admin context"); }
        $widget = \\Elementor\\Plugin::instance()->widgets_manager->get_widget_types()["wpe-button"];
        $control = $widget->get_controls("shadow_wpe_preset");
        echo isset($control["options"]["wpe-custom-wp6-admin-shadow"]) && str_contains($control["selectors_dictionary"]["wpe-custom-wp6-admin-shadow"] ?? "", "var(--wp--preset--shadow--wpe-custom-wp6-admin-shadow") ? "yes" : "no";
      `, true);
      expect(found).toBe('yes');
      const rows = field().getByRole('group', { name: /^Custom shadow [0-9]+$/ });
      const index = await rows.evaluateAll((items) => items.findIndex((el) => el.querySelector('input[aria-label="Stable slug"]')?.value === 'wpe-custom-wp6-admin-shadow'));
      expect(index).toBeGreaterThanOrEqual(0);
      await rows.nth(index).getByRole('button', { name: /^Remove custom shadow/ }).click();
      await save();
      await expect(field().locator('.wpec__value')).not.toHaveValue(/wpe-custom-wp6-admin-shadow/);
    });
  } finally {
    run(`
      $old = json_decode(base64_decode("${backup}"), true);
      if ($old === null) { delete_option("wpessential_site_kit"); } else { update_option("wpessential_site_kit", $old); }
      wp_clean_theme_json_cache();
      echo "restored";
    `);
    if (!wasOn) await setModule(page, 'site-kit', false);
  }
});

test('WP15 custom viewport icon persists and responsive CSS compiles', async ({ page, audit }) => {
  await openAdmin(page, 'wpessential-module-site-kit');
  const wasOn = (await toggle(page).getAttribute('aria-checked')) === 'true';
  if (!wasOn) await setModule(page, 'site-kit', true);
  const run = (code) => wp('--user=admin eval \'eval(base64_decode("' + Buffer.from(code).toString('base64') + '"));\'').trim().split('\n').at(-1);
  const backup = run('echo base64_encode(wp_json_encode(get_option("wpessential_site_kit", null)));');
  const created = JSON.parse(run(`require_once ABSPATH . "wp-admin/includes/image.php"; $source = WP_PLUGIN_DIR . "/wpessential/wordpress-org/assets/icon-128x128.png"; $bits = wp_upload_bits("wp15-viewport-icon.png", null, file_get_contents($source)); if (!empty($bits["error"])) { echo wp_json_encode(["error" => $bits["error"]]); return; } $id = wp_insert_attachment(["post_mime_type" => "image/png", "post_title" => "WP15 viewport icon", "post_status" => "inherit"], $bits["file"]); wp_update_attachment_metadata($id, wp_generate_attachment_metadata($id, $bits["file"])); echo wp_json_encode(["id" => $id, "url" => wp_get_attachment_url($id)]);`));
  expect(created.id).toBeGreaterThan(0);
  const save = async (selector, button, persisted) => {
    await page.locator(selector).getByRole('button', { name: button, exact: true }).click();
    await expect.poll(persisted, { timeout: 15000 }).toBe(true);
  };
  try {
    await audit('site-kit', 'custom viewport media icon persists and drives responsive CSS', async () => {
      await openAdmin(page, 'wpessential-site-kit&group=layout');
      const field = page.locator('#wpe-sk-layout .wpec--breakpoints');
      const tabletWasOn = await field.getByRole('switch', { name: 'Tablet', exact: true }).isChecked();
      const phoneWasOn = await field.getByRole('switch', { name: 'Phone', exact: true }).isChecked();
      await field.getByRole('button', { name: /Add custom screen size/ }).click();
      const row = field.locator('.wpec-bps__row.is-custom').last();
      await expect.poll(() => field.getByRole('switch', { name: 'Tablet', exact: true }).isChecked()).toBe(tabletWasOn);
      await expect.poll(() => field.getByRole('switch', { name: 'Phone', exact: true }).isChecked()).toBe(phoneWasOn);
      await expect(row.getByRole('switch')).toBeChecked();
      await expect(row.locator('.wpec-bps__w')).toHaveValue('800');
      await expect(field.locator('.wpec-bps__row').last()).toHaveClass(/is-custom/);
      await row.locator('.wpec-bps__name').fill('WP15 viewport');
      await row.locator('.wpec-bps__name').blur();
      await row.locator('.wpec-bps__w').fill('840');
      await row.locator('.wpec-bps__w').blur();
      await row.locator('.wpec-media__drop').click();
      const modal = page.locator('.media-modal');
      await expect(modal).toBeVisible();
      const libraryTab = modal.getByRole('tab', { name: 'Media Library', exact: true });
      if (await libraryTab.count()) await libraryTab.click();
      await modal.locator(`.attachment[data-id="${created.id}"]`).click();
      await modal.locator('.media-button-select').click();
      await expect(field.locator('.wpec__value')).toHaveValue(new RegExp(created.url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      await expect(row.locator('.wpec-media__thumb img')).toHaveAttribute('src', created.url);
      const key = await field.locator('.wpec__value').evaluate((input) => Object.keys(JSON.parse(input.value)).find((name) => name.startsWith('custom_')));
      expect(key).toBeTruthy();
      await row.getByRole('switch', { name: 'WP15 viewport', exact: true }).check();
      await save('#wpe-sk-layout', 'Save changes', () => {
        const stored = JSON.parse(run('echo wp_json_encode(get_option("wpessential_site_kit", []));'));
        return stored.values?.breakpoints?.[key]?.icon?.id === created.id && stored.values?.breakpoints?.[key]?.w === 840 && stored.values?.breakpoints?.[key]?.on === true;
      });
      await openAdmin(page, 'wpessential-site-kit&group=layout');
      const savedField = page.locator('#wpe-sk-layout .wpec--breakpoints');
      const saved = JSON.parse(await savedField.locator('.wpec__value').inputValue());
      expect(saved[key]).toMatchObject({ custom: true, label: 'WP15 viewport', w: 840, on: true, icon: { id: created.id, url: created.url } });

      await openAdmin(page, 'wpessential-site-kit&group=type');
      const size = page.locator('#wpe-sk-type .wpec').filter({ has: page.locator('input[name="values[size_body]"]') });
      await size.locator('.wpec-devices__trigger').click();
      await size.locator(`[data-device="${key}"]`).click();
      await size.locator('.wpec-range__num').fill('18');
      await size.locator('.wpec-range__num').blur();
      await save('#wpe-sk-type', 'Save changes', () => run('echo \\WPEssential\\Modules\\SiteKit\\SiteKitCompiler::css(get_option("wpessential_site_kit")["values"]);').includes('@media (max-width: 840px)') && run('echo \\WPEssential\\Modules\\SiteKit\\SiteKitCompiler::css(get_option("wpessential_site_kit")["values"]);').includes('font-size:18px'));
      const css = run('echo \\WPEssential\\Modules\\SiteKit\\SiteKitCompiler::css(get_option("wpessential_site_kit")["values"]);');
      expect(css).toContain('@media (max-width: 840px)');
      expect(css).toContain('font-size:18px');

      const postId = Number(wp('post create --post_type=post --post_status=draft --post_title="WP15 custom breakpoint editor acceptance" --porcelain'));
      expect(postId).toBeGreaterThan(0);
      try {
        const response = await page.goto(`${BASE}/wp-admin/post.php?post=${postId}&action=edit`, { waitUntil: 'load' });
        expect(response?.status()).toBe(200);
        await page.waitForFunction((breakpointKey) => window.wp?.blocks?.getBlockType('wpessential/container') && window.wpessentialKit?.breakpoints?.some((item) => item.key === breakpointKey), key);
        const blockId = await page.evaluate((breakpointKey) => {
          const block = window.wp.blocks.createBlock('wpessential/container', { direction: { [breakpointKey]: 'column' } });
          const editor = window.wp.data.dispatch('core/block-editor');
          editor.insertBlock(block);
          editor.selectBlock(block.clientId);
          return block.clientId;
        }, key);
        expect(blockId).toBeTruthy();
        await page.getByRole('tab', { name: 'Block', exact: true }).click();
        const inspector = page.locator('.block-editor-block-inspector');
        await inspector.getByRole('tab', { name: 'Style', exact: true }).click();
        const direction = inspector.locator('.wpek-responsive-field').filter({ hasText: 'Flex direction' });
        const picker = direction.locator('.wpek-breakpoint-picker');
        await expect(picker).toBeVisible();
        await expect(picker.locator('.wpek-breakpoint-picker__total')).toHaveText('1');
        await picker.locator('.wpek-breakpoint-picker__trigger').click();
        const customOption = picker.getByRole('button', { name: /WP15 viewport.*1 customized value/ });
        await expect(customOption).toBeVisible();
        await expect(customOption.locator('.wpek-breakpoint-picker__icon-image')).toHaveAttribute('src', created.url);
        await customOption.click();
        await expect(picker.locator('.wpek-breakpoint-picker__current')).toContainText('WP15 viewport');
      } finally {
        wp(`post delete ${postId} --force`);
      }
    });
  } finally {
    run('if (' + created.id + ' > 0) { wp_delete_attachment(' + created.id + ', true); } $old = json_decode(base64_decode("' + backup + '"), true); if ($old === null) { delete_option("wpessential_site_kit"); } else { update_option("wpessential_site_kit", $old); } echo "restored";');
    if (!wasOn) await setModule(page, 'site-kit', false);
  }
});

test('Custom Code: shared editor, list and existing runtime isolation', async ({ page, audit }) => {
  await openAdmin(page, 'wpessential-module-custom-code');
  const wasOn = (await toggle(page).getAttribute('aria-checked')) === 'true';
  if (!wasOn) await setModule(page, 'custom-code', true);
  await openAdmin(page, 'wpessential-module-site-kit');
  const siteKitWasOn = (await toggle(page).getAttribute('aria-checked')) === 'true';
  if (!siteKitWasOn) await setModule(page, 'site-kit', true);
  const run = (code) => wp('--user=admin eval \'eval(base64_decode("' + Buffer.from(code).toString('base64') + '"));\'').trim().split('\n').at(-1);
  const permissions = JSON.parse(run(String.raw`
    $actor = get_current_user_id();
    $results = [];
    foreach ([$actor, 0] as $user) {
      wp_set_current_user($user);
      $results[] = [
        \WPEssential\Platform\Admin\Core\BuilderPermissions::canManage(),
        \WPEssential\Platform\Admin\Core\BuilderPermissions::canListUsers(),
        \WPEssential\Platform\Admin\Core\BuilderPermissions::canEditSource(),
        \WPEssential\Platform\Admin\Core\BuilderPermissions::canManageSource(),
        current_user_can(\WPEssential\Platform\Admin\Core\BuilderPermissions::THEME)
      ];
    }
    wp_set_current_user($actor);
    echo wp_json_encode($results);
  `));
  expect(permissions).toEqual([Array(5).fill(true), Array(5).fill(false)]);
  const backup = run('echo base64_encode(wp_json_encode(get_option("wpessential_site_kit_snippets", null)));');
  const marker = '--wpe-wp7-audit: 123';
  try {
    await audit('site-kit', 'snippet admin lifecycle and frontend isolation', async () => {
      run('update_option("wpessential_site_kit_snippets", []); echo "ready";');
      // Exercise real site-scoped SQL and stop mail at the WordPress transport boundary.
      const checked = JSON.parse(run(String.raw`
        global $wpdb;
        $db = new \WPEssential\Platform\Database\NativeWpdbAdapter($wpdb);
        $repo = new \WPEssential\Modules\CustomCode\Persistence\WpdbCustomCodeRepository($db, get_current_network_id(), get_current_blog_id());
        $tables = new \WPEssential\Modules\CustomCode\Persistence\CustomCodeTableNames($db);
        $editor = new \WPEssential\Modules\CustomCode\Persistence\CustomCodeDraftEditor($repo);
        $handler = new \WPEssential\Modules\CustomCode\Persistence\CustomCodeDraftEditorAjaxHandler($editor);
        $data = ['name'=>'Revision test','description'=>'QA','language'=>'css','priority'=>10,'hook_location'=>'header_before','source_code'=>'body{color:red}','display_rules'=>['roles'=>['administrator'],'post_types'=>['page'],'exclude_ids'=>[53]]];
        $id = $editor->save($data, get_current_user_id())['id'];
        try {
          $draftRow = $editor->read($id);
          $day = substr($draftRow['updated_at'], 0, 10);
          $listing = new \WPEssential\Modules\CustomCode\Persistence\CustomCodeListReadModel($repo);
          $results = $listing->list(['view'=>'draft','search'=>$draftRow['shortcode_key'],'display_date'=>true,'order_by'=>'display_date','activated_from'=>$day,'activated_to'=>$day]);
          if ($results['total'] !== 1 || $results['items'][0]['author_name'] !== wp_get_current_user()->display_name) throw new RuntimeException('Draft display date or author mismatch');
          $inspection = $handler->handle(['operation'=>'inspect','mode'=>'html','source'=>'<p onclick="remove()">Hello</p>']);
          if ($inspection['proposal'] !== '<p>Hello</p>') throw new RuntimeException('Unsafe attribute retained');
          $calls = [];
          $runtime = new \WPEssential\Platform\Admin\Core\PromptRuntime(static function($prompt) use (&$calls) {
            $calls[] = $prompt;
            return new class {
              public function generate_text() { return 'body { color: green; }'; }
            };
          });
          $limit = 'wpe_prompt_' . get_current_user_id();
          delete_transient($limit);
          try {
            try { $runtime->generate('unconfirmed', false); } catch (InvalidArgumentException $e) {}
            $answer = $runtime->generate('CSS example', true);
            $repeat = $runtime->generate('duplicate', true);
            if ($calls !== ['CSS example'] || !isset($repeat['error']) || $answer['text'] !== 'body { color: green; }') throw new RuntimeException('Prompt consent or rate limit failed');
          } finally { delete_transient($limit); }
          $copy = $handler->handle(['operation'=>'duplicate','id'=>$id,'expected_revision'=>1]);
          if ($copy['id'] === $id || $copy['status'] !== 'draft') throw new RuntimeException('Expected an independent draft');
          $life = new \WPEssential\Modules\CustomCode\Persistence\CustomCodeLifecycleService($repo);
          $review = ['operation'=>'review','id'=>$copy['id'],'confirmed'=>true];
          $pending = $handler->handle($review + ['expected_revision'=>1,'decision'=>'request']);
          if (!$pending['can_withdraw'] || $pending['review']['state'] !== 'pending') throw new RuntimeException('Missing review');
          $blocked = 0;
          try { $life->apply($copy['id'], 2, 'activate'); } catch (RuntimeException $e) { $blocked++; }
          try { $handler->handle($review + ['expected_revision'=>2,'decision'=>'approve']); } catch (RuntimeException $e) { $blocked++; }
          if ($blocked !== 2) throw new RuntimeException('Review bypass');
          $handler->handle($review + ['expected_revision'=>2,'decision'=>'withdraw']);
          $life->apply($copy['id'], 3, 'trash');
          $conflict = false;
          try { $life->apply($copy['id'], 1, 'delete'); } catch (RuntimeException $e) { $conflict = true; }
          if (!$conflict || !$repo->find($copy['id'])) throw new RuntimeException('Stale delete was accepted');
          $life->apply($copy['id'], 4, 'delete');
          if ($repo->find($copy['id']) !== null) throw new RuntimeException('Deletion failed');
          $proposed = $handler->handle(['operation'=>'import-draft','proposal'=>true,'record'=>['name'=>'Team proposal','save_status'=>'active'] + $data]);
          if ($proposed['status'] !== 'draft' || $proposed['review']['state'] !== 'pending') throw new RuntimeException('Proposal protection missing');
          $owner = get_current_user_id();
          $reviewer = wp_insert_user(['user_login'=>uniqid('wpe-review-'),'user_pass'=>wp_generate_password(),'role'=>'administrator']);
          if (is_wp_error($reviewer)) throw new RuntimeException('Could not prepare reviewer');
          try {
            wp_set_current_user($reviewer);
            $approved = $handler->handle(['operation'=>'review','id'=>$proposed['id'],'expected_revision'=>1,'decision'=>'approve','confirmed'=>true]);
            if ($approved['status'] !== 'draft' || $approved['review']['state'] !== 'approved') throw new RuntimeException('Unexpected approval');
            $changed = $editor->save(['id'=>$proposed['id'],'expected_revision'=>2] + $data, $reviewer);
            if ($changed['review']['state'] !== 'changed') throw new RuntimeException('Edit retained approval');
            $life->apply($proposed['id'], 3, 'trash');
            $life->apply($proposed['id'], 4, 'delete');
          } finally {
            wp_set_current_user($owner);
            require_once ABSPATH . 'wp-admin/includes/user.php';
            wp_delete_user($reviewer, $owner);
          }
          $editor->save(['source_code'=>'body{color:blue}','expected_revision'=>1,'id'=>$id] + $data, get_current_user_id());
          $request = ['id'=>$id,'expected_revision'=>2,'number'=>1];
          $prior = $handler->handle(['operation'=>'compare'] + $request);
          $restore = $handler->handle(['operation'=>'restore','confirmed'=>true] + $request);
          $stale = false;
          try { $handler->handle(['operation'=>'restore','confirmed'=>true] + $request); } catch (RuntimeException $e) { $stale = true; }
          $mail = null;
          require_once ABSPATH . WPINC . '/PHPMailer/Exception.php';
          require_once ABSPATH . WPINC . '/PHPMailer/PHPMailer.php';
          add_filter('pre_wp_mail', static function($result, $args) use (&$mail) {
            $mailer = new \PHPMailer\PHPMailer\PHPMailer(true);
            $mailer->setFrom('test@example.invalid');
            $mailer->addAddress($args['to']);
            $mailer->Subject = $args['subject'];
            $mailer->Body = $args['message'];
            $mailer->isSMTP();
            $mailer->preSend();
            $mail = $args;
            $mail['mime'] = $mailer->getSentMIMEMessage();
            return true;
          }, PHP_INT_MAX, 2);
          $handler->handle(['operation'=>'email','confirmed'=>true,'recipient'=>'qa@example.invalid','revision'=>3,'id'=>$id]);
          $older = $handler->handle(['operation'=>'history','id'=>$id,'before'=>3])['items'];
          if (array_map('intval', array_column($older, 'revision_no')) !== [2, 1]) throw new RuntimeException('Unexpected revision page');
          $payload = json_decode($mail['message'], true);
          $php = $handler->handle(['operation'=>'export-php','revision'=>3,'id'=>$id])['code'];
          token_get_all('<?php ' . $php, TOKEN_PARSE);
          if (!str_contains($php, 'wp_head') || !str_contains($php, 'body{color:red}') || !str_contains($php, 'is_singular') || !str_contains($php, 'administrator')) {
            throw new RuntimeException('Missing PHP output or targeting');
          }
          delete_transient('wpe_cc_mail_' . get_current_user_id());
          $handler->handle(['operation'=>'email','format'=>'php','confirmed'=>true,'recipient'=>'qa@example.invalid','revision'=>3,'id'=>$id]);
          if ($mail['message'] !== $php) throw new RuntimeException('Email must match saved PHP export');
          $handler->handle(['operation'=>'validate','record'=>$data]);
          if ($editor->read($id)['revision_no'] !== 3) throw new RuntimeException('Validation changed the record');
          $locked = $editor->save(['lock_on_save'=>true,'expected_revision'=>3,'id'=>$id] + $data, get_current_user_id());
          if (!$locked['is_locked'] || $locked['revision_no'] !== 4) throw new RuntimeException('Protection must share the saved revision');
          $rejected = false;
          try { $editor->save(['lock_on_save'=>false,'expected_revision'=>4,'id'=>$id] + $data, get_current_user_id()); } catch (RuntimeException $e) { $rejected = true; }
          if (!$rejected || $editor->read($id)['revision_no'] !== 4) throw new RuntimeException('Saving cannot bypass a stored lock');
          $functions = $handler->handle(['operation'=>'completions']);
          $lint = $handler->handle(['operation'=>'php-check','source'=>'echo "never run"']);
          $valid = $handler->handle(['operation'=>'php-check','source'=>'echo "never run";']);
          if (!$lint['semicolon'] || !$valid['valid'] || !str_contains($mail['mime'], 'qa@example.invalid') || !str_contains($mail['mime'], 'body{color:red}')) {
            throw new RuntimeException('Unexpected syntax check or MIME export');
          }
          echo wp_json_encode([$prior['source_code'], $restore['status'], $restore['revision_no'], $restore['display_rules']['exclude_ids'], $stale, $mail['to'], $payload['record']['source_code'], in_array('get_option()', $functions['functions'], true)]);
        } finally {
          delete_transient('wpe_cc_mail_' . get_current_user_id());
          $wpdb->delete($tables->revisions, ['snippet_id'=>$id,'network_id'=>get_current_network_id(),'site_id'=>get_current_blog_id()]);
          $wpdb->delete($tables->snippets, ['id'=>$id,'network_id'=>get_current_network_id(),'site_id'=>get_current_blog_id()]);
        }
      `));
      expect(checked).toEqual(['body{color:red}', 'draft', 3, [53], true, 'qa@example.invalid', 'body{color:red}', true]);
      await openAdmin(page, 'wpessential-site-kit&group=snippets');
      await expect(page).toHaveURL(/page=wpessential-custom-code/);
      await openAdmin(page, 'wpessential-site-kit');
      await expect(page.getByRole('tab', { name: 'Custom code' })).toHaveCount(0);
      const listRequests = [];
      const editorRequests = [];
      await page.route('**/wp-admin/admin-ajax.php', async (route) => {
        const params = new URLSearchParams(route.request().postData() || '');
        if (params.get('type') === 'custom-code.editor') {
          const payload = JSON.parse(params.get('payload_json') || '{}');
          if (payload.operation === 'php-check' || payload.operation === 'completions') {
            await route.continue();
            return;
          }
          editorRequests.push(payload);
          const data = payload.operation === 'read'
            ? { id: 'listitem1', name: 'Remote sample', description: 'Synthetic test row',
                language: 'css', source_code: 'body { color: red; }', priority: 20,
                hook_location: 'header_before', status: 'draft', revision_no: 2, is_locked: false }
            : { id: 'managed1', name: payload.record.name, description: payload.record.description,
                language: payload.record.language, source_code: payload.record.source_code,
                priority: payload.record.priority, hook_location: payload.record.hook_location,
                status: 'draft', revision_no: 1, is_locked: false };
          await route.fulfill({ status: 200, contentType: 'application/json',
            body: JSON.stringify({ success: true, data }) });
          return;
        }
        if (params.get('type') !== 'custom-code.list') {
          await route.continue();
          return;
        }
        const payload = JSON.parse(params.get('payload_json') || '{}');
        listRequests.push(payload);
        const hasSearch = Boolean(payload.search);
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: {
              items: hasSearch ? [] : [{
                id: 'listitem1',
                name: 'Remote sample',
                description: 'Synthetic test row',
                language: 'css',
                priority: 20,
                hook_location: 'header_before',
                shortcode_key: 'wpecc_listitem1',
                author_id: 3,
                revision_no: 2,
                status: 'draft',
                is_locked: false,
                created_at: '2026-12-14 10:00:00',
                updated_at: '2026-12-14 11:00:00',
                activated_at: '2026-12-14 11:00:00',
                breakpoint_count: 1,
                target_count: 2,
              }],
              page: 1,
              per_page: 20,
              total: hasSearch ? 0 : 21,
              total_pages: hasSearch ? 0 : 2,
              views: hasSearch
                ? { all: 0, active: 0, inactive: 0, draft: 0, locked: 0, trash: 0 }
                : { all: 21, active: 0, inactive: 0, draft: 21, locked: 0, trash: 0 },
            },
          }),
        });
      });
      await openAdmin(page, 'wpessential-custom-code');
      const managedPanel = page.locator('[data-wpe-custom-code-list-panel]');
      const managedTable = page.locator('[data-wpe-custom-code-list]');
      await expect(managedPanel).toBeVisible();
      const sampleRow = managedTable.locator('tbody > tr[data-wpe-custom-code-row]');
      await expect(sampleRow).toContainText('Remote sample');
      await managedPanel.getByRole('button', { name: 'Add New' }).click();
      const managedEditor = page.locator('[data-wpe-managed-editor]');
      await expect(managedEditor).toBeVisible();
      const converted = await managedEditor.evaluate(form => {
        const zone = form.querySelector('#wpessential-custom-code-timezone');
        const start = form.querySelector('#wpessential-custom-code-starts');
        start.value = '2030-01-01T12:00';
        zone.value = 'Asia/Karachi';
        zone.dispatchEvent(new Event('change'));
        const local = start.value;
        zone.value = 'UTC';
        zone.dispatchEvent(new Event('change'));
        const utc = start.value;
        start.value = '';
        return [local, utc];
      });
      expect(converted).toEqual(['2030-01-01T17:00', '2030-01-01T12:00']);
      await managedEditor.getByLabel('Name').fill('New managed draft');
      await managedEditor.getByLabel('Description').fill('Draft only');
      await expect(managedPanel).toBeHidden();
      await expect(managedEditor.locator('.wpe-ui-builder-workspace')).toHaveCount(1);
      await managedEditor.locator('summary').filter({ hasText: 'Code' }).first().click();
      await managedEditor.getByLabel('Language').selectOption('php');
      const phpEditor = managedEditor.locator('.wpe-source-block .CodeMirror');
      await expect(phpEditor).toBeVisible();
      const oldDirection = await page.evaluate(() => document.documentElement.dir);
      try {
        await page.evaluate(() => { document.documentElement.dir = 'rtl'; });
        await managedEditor.getByRole('button', { name: 'Generate with AI' }).click();
        const promptDialog = page.getByRole('dialog', { name: 'Generate a code proposal' });
        await expect(promptDialog).toBeVisible();
        await promptDialog.getByLabel('Prompt to send').fill('مثال');
        await promptDialog.getByRole('button', { name: 'Close', exact: true }).click();
        await expect(promptDialog).toHaveCount(0);
      } finally {
        await page.evaluate(dir => { document.documentElement.dir = dir; }, oldDirection);
      }
      await phpEditor.locator('.CodeMirror-lines').click();
      await page.keyboard.type('add_act');
      await expect(managedEditor.getByRole('option', { name: 'add_action()', exact: true })).toBeVisible();
      await page.keyboard.press('Enter');
      await expect.poll(() => phpEditor.evaluate(node => node.CodeMirror.getValue())).toBe('add_action()');
      await page.keyboard.press('Control+a');
      await page.keyboard.press('Backspace');
      await expect(managedEditor.locator('#wpessential-custom-code-status option[value="active"]')).toBeDisabled();
      await phpEditor.locator('.CodeMirror-lines').click();
      await page.keyboard.insertText('<?php echo "inert"');
      await expect.poll(() => phpEditor.evaluate(node => node.CodeMirror.getValue())).toBe('<?php echo "inert"');
      await expect(managedEditor.getByLabel('Source code')).toHaveValue('<?php echo "inert"');
      const checkCode = managedEditor.getByRole('button', { name: 'Check & fix', exact: true });
      await checkCode.click();
      await expect(managedEditor.locator('.wpe-code-actions [role="status"]')).toContainText('Line 1:');
      await page.getByRole('button', { name: 'Apply fixes', exact: true }).click();
      await managedEditor.getByRole('button', { name: 'Undo fix', exact: true }).click();
      await expect.poll(() => phpEditor.evaluate(node => node.CodeMirror.getValue())).toBe('<?php echo "inert"');
      await checkCode.click();
      await expect(managedEditor.locator('.wpe-code-actions [role="status"]')).toContainText('Line 1:');
      await page.getByRole('button', { name: 'Apply fixes', exact: true }).click();
      await expect.poll(() => phpEditor.evaluate(node => node.CodeMirror.getValue())).toBe('<?php echo "inert";');
      await expect(managedEditor.getByLabel('Source code')).toHaveValue('<?php echo "inert";');
      await managedEditor.getByRole('button', { name: 'Save draft' }).click();
      await expect(managedEditor).toBeHidden();
      await expect(managedPanel).toContainText('Snippet saved.');
      expect(editorRequests.at(-1)).toMatchObject({ operation: 'save', record: {
        name: 'New managed draft', language: 'php', source_code: 'echo "inert";', save_status: 'draft', confirm_activation: false,
        priority: 10, hook_location: 'header_before',
      } });
      expect(editorRequests.at(-1).record).not.toHaveProperty('status');
      await sampleRow.hover();
      await sampleRow.getByRole('button', { name: 'Edit', exact: true }).click();
      await expect(managedEditor).toBeVisible();
      await expect(managedEditor.getByLabel('Name')).toHaveValue('Remote sample');
      expect(editorRequests.at(-1)).toEqual({ operation: 'read', id: 'listitem1' });
      await managedEditor.getByRole('button', { name: 'Cancel', exact: true }).click();
      await expect(managedEditor).toBeHidden();

      await expect(sampleRow).toContainText('CSS');
      await expect(sampleRow).toContainText('Header — Before');
      await expect(sampleRow).toContainText('1 selected');
      await expect(sampleRow).toContainText('2 conditions');
      await expect(managedPanel.locator('.wpe-ui-views')).toContainText('All21');
      await expect(managedPanel.locator('.wpe-ui-views')).toContainText('Active0');
      await expect(managedPanel.locator('.wpe-ui-views')).toContainText('Draft21');
      await managedPanel.getByRole('button', { name: 'Next page' }).first().click();
      expect(listRequests.at(-1)).toMatchObject({ page: 2, per_page: 20 });
      await managedPanel.locator('[data-wpe-view="draft"]').click();
      expect(listRequests.at(-1)).toMatchObject({ view: 'draft', page: 1 });
      await managedPanel.locator('[data-wpe-view="all"]').click();
      await managedPanel.getByRole('combobox', { name: 'Filter by language' }).selectOption('css');
      await managedPanel.getByRole('button', { name: 'Filter', exact: true }).click();
      expect(listRequests.at(-1)).toMatchObject({ language: 'css', page: 1 });
      await managedPanel.locator('#wpessential-custom-code-table-settings').click();
      const settings = page.locator('#wpessential-custom-code-table-settings-panel');
      await settings.getByLabel('Show Locked tab').uncheck();
      await expect(managedPanel.locator('[data-wpe-view="locked"]')).toHaveCount(0);
      await settings.getByLabel('Show Locked tab').check();
      await expect(managedPanel.locator('[data-wpe-view="locked"]')).toHaveCount(1);
      await settings.getByLabel('Priority range').check();
      await settings.getByRole('button', { name: 'Close', exact: true }).click();
      await managedPanel.getByRole('spinbutton', { name: 'Priority range minimum' }).fill('10');
      await managedPanel.getByRole('spinbutton', { name: 'Priority range maximum' }).fill('30');
      await managedPanel.getByRole('button', { name: 'Filter', exact: true }).click();
      expect(listRequests.at(-1)).toMatchObject({ language: 'css', priority_min: 10, priority_max: 30, page: 1 });
      const listSearch = managedPanel.getByRole('searchbox', { name: 'Search Custom Code snippets' });
      await listSearch.fill('nothing matches');
      await managedPanel.getByRole('button', { name: 'Search Custom Code snippets' }).click();
      await expect(sampleRow).toHaveCount(0);
      expect(listRequests.at(-1)).toMatchObject({ search: 'nothing matches', view: 'all', page: 1, per_page: 20 });
      await expect(managedTable.locator('tbody')).toContainText('No custom code snippets found.');
      await page.unroute('**/wp-admin/admin-ajax.php');
      await expect(managedTable.locator('thead [data-wpe-column="name"]')).toBeVisible();
      await expect(managedTable.locator('thead [data-wpe-column="devices"]')).toBeHidden();
      await managedPanel.locator('#wpessential-custom-code-table-settings').click();
      await expect(settings).toBeVisible();
      await expect(settings).toContainText('Columns');
      await settings.getByRole('button', { name: 'Close', exact: true }).click();
      await expect(settings).toBeHidden();
      await expect(managedPanel.locator('#wpessential-custom-code-table-settings')).toHaveAttribute('aria-expanded', 'false');
      await expectManagedOnly(page);
      const database = String.raw`
        global $wpdb;
        $db = new \WPEssential\Platform\Database\NativeWpdbAdapter($wpdb);
        $repo = new \WPEssential\Modules\CustomCode\Persistence\WpdbCustomCodeRepository($db, get_current_network_id(), get_current_blog_id());
        $tables = new \WPEssential\Modules\CustomCode\Persistence\CustomCodeTableNames($db);
        $editor = new \WPEssential\Modules\CustomCode\Persistence\CustomCodeDraftEditor($repo);
      `;
      const importNames = ['Import A ', 'Import B '].map(name => name + Date.now());
      try {
        await managedPanel.locator('[data-wpe-cptui-import]').click();
        const importer = page.getByRole('dialog', { name: 'Import Custom Code' });
        const batch = JSON.stringify({ version: 1, module: 'custom-code', records: importNames.map(name => ({
          name, description: 'QA', priority: 10, hook_location: 'header_before', language: 'css', source_code: 'body{color:red}',
          status: 'active', save_status: 'active', confirm_activation: true, display_rules: {}, breakpoint_ids: [],
        })) });
        await importer.locator('textarea').fill(batch);
        await importer.getByRole('button', { name: 'Preview import' }).click();
        await expect(importer.getByRole('button', { name: 'Create drafts' })).toBeEnabled();
        page.once('dialog', prompt => prompt.accept());
        await importer.getByRole('button', { name: 'Create drafts' }).click();
        await expect(importer).toBeHidden();
        await expect(managedPanel).toContainText('Imported 2 inactive drafts.');
        await managedPanel.locator('[data-wpe-cptui-import]').click();
        await importer.locator('textarea').fill(batch);
        await importer.getByRole('button', { name: 'Preview import' }).click();
        await expect(importer).toContainText('Name conflict');
        await importer.getByRole('button', { name: 'Close', exact: true }).click();
        // Exercise the actual AJAX handlers and persisted revisions after removing the fixture route.
        // Select the WordPress RTL stylesheets before admin rendering, keeping the English strings.
        const rtlFixture = `<?php
          add_action('init', static function () {
            if (is_admin() && isset($_GET['wpe_e2e_rtl']) && current_user_can('manage_options')) {
              $GLOBALS['wp_locale']->text_direction = 'rtl';
            }
          }, -999);
        `;
        expect(run("wp_mkdir_p(WPMU_PLUGIN_DIR); echo file_put_contents(WPMU_PLUGIN_DIR . '/wpe-e2e-direction.php', base64_decode('" + Buffer.from(rtlFixture).toString('base64') + "')) ? 'ready' : 'failed';")).toBe('ready');
        const listUrl = new URL(page.url());
        for (const [savedName, direction] of [[importNames[0], 'ltr'], [importNames[1], 'rtl']]) {
          if (direction === 'rtl') listUrl.searchParams.set('wpe_e2e_rtl', '1');
          await page.goto(listUrl.href, { waitUntil: 'load' });
          await expect(page.locator('html')).toHaveCSS('direction', direction);
          if (direction === 'rtl') await expect(page.locator('body')).toHaveClass(/\brtl\b/);
          await listSearch.fill(savedName);
          await managedPanel.getByRole('button', { name: 'Search Custom Code snippets' }).click();
          const liveRow = managedTable.locator('tbody > tr[data-wpe-custom-code-row]').filter({ hasText: savedName });
          const editSaved = async () => {
            await liveRow.locator('[data-wpe-column="name"]').hover();
            await liveRow.locator('[data-wpe-row-action="edit"]').click();
            await expect(managedEditor.getByLabel('Name')).toHaveValue(savedName);
          };
          await editSaved();
          await managedEditor.getByLabel('Description').fill('دوسری ترمیم ۲');
          if (!await phpEditor.isVisible()) await managedEditor.locator('summary').filter({ hasText: 'Code' }).first().click();
          await expect(managedEditor.locator('.wpe-code-frame')).toHaveCSS('direction', 'ltr');
          await phpEditor.evaluate(node => node.CodeMirror.setValue('body{colro:red}'));
          await checkCode.click();
          await page.getByRole('button', { name: 'Apply fixes', exact: true }).click();
          await expect(managedEditor.getByLabel('Source code')).toHaveValue('body{color:red}');
          const saveDraft = managedEditor.getByRole('button', { name: 'Save draft', exact: true });
          await saveDraft.click();
          await expect(managedEditor).toBeHidden();
          await editSaved();
          await managedEditor.getByRole('button', { name: 'Export PHP code' }).click();
          const exportedPhp = page.getByRole('dialog', { name: 'Export PHP code' });
          await expect(exportedPhp.locator('pre.wpe-ui-builder-export__highlight')).toHaveCSS('direction', 'ltr');
          await expect(exportedPhp).toContainText('wp_head');
          await expect(exportedPhp).toContainText('body{color:red}');
          await exportedPhp.getByRole('button', { name: 'Close', exact: true }).click();
          await managedEditor.getByRole('button', { name: 'Revision history' }).click();
          const revisions = page.getByRole('dialog', { name: 'Revision history' });
          await revisions.getByRole('button', { name: 'View revision 1' }).click();
          await expect(revisions.locator('.wpe-ui-builder-history__new')).toContainText(['دوسری ترمیم ۲']);
          await revisions.getByRole('button', { name: 'Restore as draft' }).click();
          await page.getByRole('dialog', { name: 'Restore revision 1?' }).getByRole('button', { name: 'Restore draft' }).click();
          await expect(managedEditor).toBeHidden();
          await editSaved();
          await expect(managedEditor.getByLabel('Description')).toHaveValue('QA');
          await managedEditor.getByRole('button', { name: 'Export for review', exact: true }).click();
          const proposalDialog = page.getByRole('dialog', { name: 'Custom Code review proposal' });
          const proposal = JSON.parse(await proposalDialog.locator('textarea').inputValue());
          expect(proposal.proposal).toBe(true);
          expect(proposal.record.language).toBe('css');
          expect(proposal.record).not.toHaveProperty('id');
          expect(proposal.record).not.toHaveProperty('status');
          await proposalDialog.getByRole('button', {name: 'Close', exact: true}).click();
          const reviewAction = async label => {
            await managedEditor.getByRole('button', { name: label, exact: true }).click();
            await page.getByRole('dialog', { name: label + '?' }).getByRole('button', { name: label, exact: true }).click();
            await expect(managedEditor).toBeHidden();
            await editSaved();
          };
          await reviewAction('Request review');
          await expect(saveDraft).toBeDisabled();
          await expect(managedEditor.getByLabel('Description')).toBeDisabled();
          await expect(managedEditor.getByRole('button', { name: 'Move to Trash' })).toBeDisabled();
          await managedEditor.getByRole('button', { name: 'Revision history' }).click();
          await revisions.getByRole('button', { name: 'View revision 1', exact: true }).click();
          await expect(revisions.locator('.wpe-ui-builder-history__compare')).toBeVisible();
          await expect(revisions.getByRole('button', { name: 'Restore as draft' })).toHaveCount(0);
          await revisions.getByRole('button', { name: 'Close', exact: true }).click();
          await reviewAction('Withdraw review');
          await expect(saveDraft).toBeEnabled();
          await expect(managedEditor.getByLabel('Description')).toBeEnabled();
          await managedEditor.locator('#wpessential-custom-code-locked').selectOption('locked');
          await saveDraft.click();
          await expect(managedEditor).toBeHidden();
          await liveRow.locator('[data-wpe-column="name"]').hover();
          await liveRow.locator('[data-wpe-row-action="unlock"]').click();
          await editSaved();
          await managedEditor.getByRole('button', { name: 'Move to Trash' }).click();
          await page.getByRole('dialog', { name: /Move this managed snippet/ }).getByRole('button', { name: 'Move to Trash' }).click();
          await expect(managedEditor).toBeHidden();
          await expect(liveRow).toHaveCount(0);
          expect(run(database + "$rows = $repo->query(['status'=>'trash']); echo in_array('" + savedName + "', array_column($rows, 'name'), true) ? 'trashed' : 'missing';")).toBe('trashed');
        }
      } finally {
        run(database + String.raw`
          $fixture = WPMU_PLUGIN_DIR . '/wpe-e2e-direction.php';
          if (is_file($fixture)) wp_delete_file($fixture);
          foreach (${JSON.stringify(importNames)} as $name) {
            foreach ($repo->query(['search'=>$name,'status'=>['draft','trash','inactive','active']]) as $entry) {
              if ($entry['name'] !== $name) continue;
              $scope = ['network_id'=>get_current_network_id(),'site_id'=>get_current_blog_id()];
              $wpdb->delete($tables->revisions, ['snippet_id'=>$entry['id']] + $scope);
              $wpdb->delete($tables->snippets, ['id'=>$entry['id']] + $scope);
            }
          }
        `);
      }
      const manual = JSON.parse(run(database + String.raw`
        $record = $editor->save(['name'=>'Manual test','description'=>'QA','language'=>'html','priority'=>10,'hook_location'=>'shortcode',
          'source_code'=>'<strong>WPEManualAudit</strong><span>{{label}} {{year}}</span>','save_status'=>'active','confirm_activation'=>true,
          'organization'=>['tags'=>['qa'],'note'=>'private note','pin'=>true],'display_rules'=>['groups'=>'guest & front | signed-in & type:page']], get_current_user_id());
        $post = wp_insert_post(['post_type'=>'page','post_status'=>'publish','post_title'=>'Manual placement QA',
          'post_content'=>'<!-- wp:shortcode -->[wpe_snippet key="'.$record['shortcode_key'].'" class="audit-placement" label="Example"]<!-- /wp:shortcode -->' .
            '<!-- wp:wpessential/snippet ' . wp_json_encode(['snippetKey'=>$record['shortcode_key'],'label'=>'Block','wrapperClass'=>'native-placement']) . ' /-->']);
        $diagnostic = $editor->save(['name'=>'Script attribution','description'=>'QA','language'=>'javascript','priority'=>10,'hook_location'=>'footer_before',
          'source_code'=>'setTimeout(function(){ throw new Error("Async diagnostic"); }, 0);','save_status'=>'active','confirm_activation'=>true,
          'display_rules'=>['condition'=>'pages','page_ids'=>[$post]]], get_current_user_id());
        echo wp_json_encode(['post'=>$post,'id'=>$record['id'],'diagnostic'=>$diagnostic['id'],'key'=>$diagnostic['diagnostic_key']]);
      `));
      const preview = await page.context().newPage();
      try {
        expect(manual.id).toMatch(/^[a-z0-9]{1,32}$/);
        expect(manual.post).toBeGreaterThan(0);
        expect(run(database + String.raw`
          $record = $editor->read('${manual.id}');
          $php = \WPEssential\Modules\CustomCode\Persistence\SnippetPhpExport::build($record);
          token_get_all('<?php ' . $php, TOKEN_PARSE);
          echo str_contains($php, 'is_singular') && str_contains($php, 'add_shortcode') && !str_contains($php, 'private note') && $record['organization']['pin'] ? 'ok' : 'invalid';
        `)).toBe('ok');
        await preview.goto(BASE + '/?page_id=' + manual.post);
        const diagnosticKey = 'wpe-js-error:' + manual.key;
        await expect.poll(() => preview.evaluate(key => sessionStorage.getItem(key), diagnosticKey)).toMatch(/^[0-9]+$/);
        await preview.evaluate(key => sessionStorage.removeItem(key), diagnosticKey);
        await expect(preview.locator('.audit-placement strong')).toHaveText('WPEManualAudit');
        await expect(preview.locator('.audit-placement span')).toHaveText(/^Example [0-9]{4}$/);
        await expect(preview.locator('.native-placement span')).toHaveText(/^Block [0-9]{4}$/);
        await expect(preview.getByText('WPEManualAudit', { exact: true })).toHaveCount(2);
        await preview.goto(BASE + '/?page_id=' + manual.post + '&wpe-safe-mode=1');
        await expect(preview.locator('body')).not.toContainText('WPEManualAudit');
        expect(await preview.evaluate(key => sessionStorage.getItem(key), diagnosticKey)).toBeNull();
      } finally {
        await preview.close();
        run(database + String.raw`
          wp_delete_post(${Number(manual.post)}, true);
          $scope = ['network_id'=>get_current_network_id(),'site_id'=>get_current_blog_id()];
          $wpdb->delete($tables->revisions, ['snippet_id'=>'${manual.diagnostic}'] + $scope);
          $wpdb->delete($tables->snippets, ['id'=>'${manual.diagnostic}'] + $scope);
          $wpdb->delete($tables->revisions, ['snippet_id'=>'${manual.id}'] + $scope);
          $wpdb->delete($tables->snippets, ['id'=>'${manual.id}'] + $scope);
        `);
      }
      // Seed existing records without reintroducing a second editor or changing the runtime.
      run('update_option("wpessential_site_kit_snippets", [["id"=>"wp7audit","title"=>"WP7 audit CSS","type"=>"css","scope"=>"all","enabled"=>true,"condition"=>"all","page_ids"=>[],"location"=>"head","priority"=>10,"code"=>":root { ' + marker + '; }"]]);');
      const front = await page.context().newPage();
      try {
        const style = front.locator('#wpessential-site-kit-snippets-inline-css');
        await front.goto(BASE + '/', { waitUntil: 'load' });
        await expect(style).toHaveCount(1);
        const cssValue = (name) => front.locator('html').evaluate((el, key) => getComputedStyle(el).getPropertyValue(key).trim(), name);
        await expect.poll(() => cssValue('--wpe-wp7-audit')).toBe('123');
        await expect.poll(() => cssValue('--wpe-wp7-second')).toBe('');
        await front.goto(BASE + '/?wpe-safe-mode=1', { waitUntil: 'load' });
        await expect(style).toHaveCount(0);
        run('$rows = get_option("wpessential_site_kit_snippets"); $rows[0]["enabled"] = false; update_option("wpessential_site_kit_snippets", $rows);');
        await front.goto(BASE + '/', { waitUntil: 'load' });
        await expect(style).toHaveCount(0);
        run('update_option("wpessential_site_kit_snippets", []);');
        await front.reload();
        await expect(style).toHaveCount(0);
      } finally {
        await front.close();
      }
    });
  } finally {
    run(' $old = json_decode(base64_decode("' + backup + '"), true); if ($old === null) { delete_option("wpessential_site_kit_snippets"); } else { update_option("wpessential_site_kit_snippets", $old); } echo "restored";');
    if (!siteKitWasOn) await setModule(page, 'site-kit', false);
    if (!wasOn) await setModule(page, 'custom-code', false);
  }
});

test('Custom Code: scoped browser snippets and opaque PHP isolation', async ({ page, anon, audit }) => {
  await openAdmin(page, 'wpessential-module-custom-code');
  const wasOn = (await toggle(page).getAttribute('aria-checked')) === 'true';
  if (!wasOn) await setModule(page, 'custom-code', true);
  await openAdmin(page, 'wpessential-custom-code');
  await expectManagedOnly(page);
  const run = (code) => wp('--user=admin eval \'eval(base64_decode("' + Buffer.from(code).toString('base64') + '"));\'').trim().split('\n').at(-1);
  const backup = run('echo base64_encode(wp_json_encode(get_option("wpessential_site_kit_snippets", null)));');
  let postId = 0;
  try {
    await audit('site-kit', 'priority, scoped browser output and inert unsupported rows', async () => {
      postId = Number(run([
        '$id = wp_insert_post(["post_title"=>"WP7 scope audit","post_type"=>"page","post_status"=>"publish","post_content"=>"<p id=\'wp7-content\'>Scope audit</p>"], true);',
        'if (is_wp_error($id)) { throw new RuntimeException($id->get_error_message()); }',
        '$base = ["title"=>"WP7 test","scope"=>"all","enabled"=>true,"condition"=>"pages","page_ids"=>[$id],"location"=>"head","priority"=>10];',
        '$rows = [',
        'array_replace($base, ["id"=>"wp7late","type"=>"js","priority"=>20,"code"=>"document.documentElement.dataset.wp7Order += \'b\';"]),',
        'array_replace($base, ["id"=>"wp7early","type"=>"js","priority"=>1,"code"=>"document.documentElement.dataset.wp7Order = \'a\';"]),',
        'array_replace($base, ["id"=>"wp7before","type"=>"html","location"=>"before_content","code"=>"<span id=\'wp7-before\'>Before</span>"]),',
        'array_replace($base, ["id"=>"wp7after","type"=>"html","location"=>"after_content","code"=>"<span id=\'wp7-after\'>After</span>"]),',
        'array_replace($base, ["id"=>"wp7admin","type"=>"html","condition"=>"all","location"=>"admin","code"=>"<span id=\'wp7-admin\'>Admin only</span>"]),',
        'array_replace($base, ["id"=>"wp7login","type"=>"html","condition"=>"all","location"=>"login","code"=>"<span id=\'wp7-login\'>Login only</span>"]),',
        'array_replace($base, ["id"=>"wp7opaque","title"=>"WP7 opaque PHP","type"=>"php","code"=>"opaque-wp7-marker"]),',
        ']; update_option("wpessential_site_kit_snippets", $rows); echo $id;',
      ].join('\n')));
      expect(postId).toBeGreaterThan(0);
      const front = await page.context().newPage();
      try {
        await front.goto(BASE + '/?page_id=' + postId, { waitUntil: 'load' });
        await expect(front.locator('html')).toHaveAttribute('data-wp7-order', 'ab');
        await expect(front.locator('#wp7-before')).toBeVisible();
        await expect(front.locator('#wp7-after')).toBeVisible();
        await expect(front.locator('#wp7-admin, #wp7-login')).toHaveCount(0);
        expect(await front.content()).not.toContain('opaque-wp7-marker');
        await front.goto(BASE + '/', { waitUntil: 'load' });
        await expect(front.locator('html')).not.toHaveAttribute('data-wp7-order', 'ab');
        await expect(front.locator('#wp7-before, #wp7-after')).toHaveCount(0);
        await front.goto(BASE + '/?page_id=' + postId + '&wpe-safe-mode=1', { waitUntil: 'load' });
        await expect(front.locator('#wp7-before, #wp7-after, #wpe-snippet-wp7early, #wpe-snippet-wp7late')).toHaveCount(0);
        await openAdmin(page, 'wpessential-custom-code');
        await expect(page.locator('#wp7-admin')).toHaveCount(1);
        await expect(page.locator('#wp7-login')).toHaveCount(0);
        await expect(page.getByRole('group', { name: 'WP7 opaque PHP', exact: true })).toHaveCount(0);
        await expectManagedOnly(page);
        const login = await anon.get(BASE + '/wp-login.php');
        expect(await login.text()).toContain('wp7-login');
        await page.reload();
        await expectManagedOnly(page);
        expect(run('$rows = get_option("wpessential_site_kit_snippets", []); foreach ($rows as $row) { if ($row["id"] === "wp7opaque") { echo $row["type"] . ":" . $row["code"]; } }')).toBe('php:opaque-wp7-marker');
      } finally {
        await front.close();
      }
    });
  } finally {
    run('if (' + postId + ' > 0) { wp_delete_post(' + postId + ', true); } $old = json_decode(base64_decode("' + backup + '"), true); if ($old === null) { delete_option("wpessential_site_kit_snippets"); } else { update_option("wpessential_site_kit_snippets", $old); } echo "restored";');
    if (!wasOn) await setModule(page, 'custom-code', false);
  }
});

test('Site Tools Kit: Customizer and admin share one published option', async ({ page, audit }) => {
  await openAdmin(page, 'wpessential-module-site-kit');
  const wasOn = (await toggle(page).getAttribute('aria-checked')) === 'true';
  if (!wasOn) await setModule(page, 'site-kit', true);
  const run = (code) => wp('--user=admin eval \'eval(base64_decode("' + Buffer.from(code).toString('base64') + '"));\'').trim().split('\n').at(-1);
  const backup = run('echo base64_encode(wp_json_encode(get_option("wpessential_site_kit", null)));');
  const legacy = run('echo base64_encode(wp_json_encode(get_theme_mod("wpessential_site", null)));');
  const setting = (key) => 'wpessential_site_kit[values][' + key + ']';
  const control = (key) => page.locator('[data-wpe-setting="' + setting(key) + '"]');
  const stored = () => JSON.parse(run('echo wp_json_encode(get_option("wpessential_site_kit", []));'));
  const themeOnly = JSON.parse(run('$kit = \\WPEssential\\Modules\\SiteKit\\SiteKitSchema::fields(); $missing = []; if (function_exists("wpessential_site_fields")) { foreach (wpessential_site_fields() as $section) { foreach ($section["fields"] as $key => $field) { if (($field["type"] ?? "") !== "heading" && !isset($kit[$key])) $missing[] = $key; } } } echo wp_json_encode($missing);'));
  expect(themeOnly).toEqual([]);
  const expandSection = async (key) => {
    await expandCustomizerControl(page, key);
    const field = control(key);
    await expect(field).toBeVisible();
    // Wait for the native sliding panel to reach the sidebar, not merely exist in the DOM.
    await expect.poll(async () => {
      const box = await field.boundingBox();
      const sidebar = await page.locator('#customize-controls').boundingBox();
      return Boolean(box && sidebar && box.x >= sidebar.x - 1 && box.x + box.width <= sidebar.x + sidebar.width + 1);
    }).toBe(true);
  };
  const openCustomizer = (section) => openCustomizerSection(page, section);
  try {
    await audit('site-kit', 'Customizer reads admin changes and publishes scalar and responsive settings', async () => {
      run('update_option("wpessential_site_kit", ["version"=>1,"values"=>["color_primary"=>"#123456","color_secondary"=>"#789abc"]]); wp_clean_theme_json_cache(); echo "ready";');
      await openAdmin(page, 'wpessential-site-kit&group=colors');
      const adminField = page.locator('.wpec').filter({ has: page.locator('input[name="values[color_primary]"]') });
      await adminField.locator('.wpec-color__hex').fill('#234567');
      await adminField.locator('.wpec-color__hex').blur();
      await page.locator('#wpe-sk-colors').getByRole('button', { name: 'Save changes', exact: true }).click();
      await expect.poll(() => stored().values.color_primary, { timeout: 15000 }).toBe('#234567');
      await openCustomizer('color_primary');
      expect(await page.evaluate(() => Boolean(window.wp.customize.panel('wpessential_site_kit')))).toBe(false);
      expect(await page.evaluate(() => Boolean(window.wp.customize.control('wpessential_site[color_primary]')))).toBe(false);
      const hex = control('color_primary').locator('.wpec-color__hex');
      await expect(hex).toHaveValue('#234567');
      await hex.fill('#345678');
      await hex.blur();
      expect(stored().values.color_primary).toBe('#234567');
      await expandSection('size_body');
      const size = control('size_body').locator('.wpec-range__num');
      await expect(size).toBeVisible();
      // An unpublished custom breakpoint must immediately appear in the shared device menu.
      await expandSection('breakpoints');
      const breakpoint = control('breakpoints');
      await expect(breakpoint.getByRole('switch', { name: 'Small phone', exact: true })).toBeVisible();
      await breakpoint.getByRole('switch', { name: 'Small phone', exact: true }).check();
      await breakpoint.getByRole('spinbutton', { name: 'Small phone width', exact: true }).fill('420');
      await breakpoint.getByRole('spinbutton', { name: 'Small phone width', exact: true }).blur();
      expect(stored().values.breakpoints).toBeUndefined();
      await expandSection('size_body');
      const device = control('size_body').locator('.wpec-devices__trigger');
      await device.click();
      await control('size_body').locator('[data-device="mobile_small"]').click();
      await expect(page.locator('#customize-preview')).toHaveAttribute('data-wpe-kit-preview', 'mobile_small');
      await expect.poll(async () => Math.round((await page.locator('#customize-preview').boundingBox())?.width ?? 0)).toBe(420);
      await size.fill('15');
      await size.blur();
      await expandSection('breakpoints');
      const smallWidth = breakpoint.getByRole('spinbutton', { name: 'Small phone width', exact: true });
      const smallEnabled = breakpoint.getByRole('switch', { name: 'Small phone', exact: true });
      await smallWidth.fill('430');
      await smallWidth.blur();
      await expect.poll(async () => Math.round((await page.locator('#customize-preview').boundingBox())?.width ?? 0)).toBe(430);
      await smallEnabled.uncheck();
      await expect(page.locator('#customize-preview')).not.toHaveAttribute('data-wpe-kit-preview', 'mobile_small');
      await smallEnabled.check();
      await smallWidth.fill('420');
      await smallWidth.blur();
      const tinyEnabled = breakpoint.getByRole('switch', { name: 'Smallest phone', exact: true });
      await expect(tinyEnabled).not.toBeChecked();
      await tinyEnabled.check();
      await expandSection('size_body');
      await device.click();
      await control('size_body').locator('[data-device="mobile_tiny"]').click();
      await expect(page.locator('#customize-preview')).toHaveAttribute('data-wpe-kit-preview', 'mobile_tiny');
      await expect.poll(async () => Math.round((await page.locator('#customize-preview').boundingBox())?.width ?? 0)).toBe(359);
      await size.fill('12');
      await size.blur();
      await device.click();
      await control('size_body').locator('[data-device="mobile_small"]').click();
      await expect(size).toHaveValue('15');
      expect(stored().values.breakpoints).toBeUndefined();
      // Native Desktop is already selected internally while a custom width is
      // displayed. Its click must still restore the shared desktop device.
      await page.locator('.wp-full-overlay-footer .devices button[data-device="desktop"]').click();
      await expect(page.locator('#customize-preview')).not.toHaveAttribute('data-wpe-kit-preview', 'mobile_small');
      await expect.poll(() => page.evaluate(() => window.wp.customize.previewedDevice.get())).toBe('desktop');
      await device.click();
      await control('size_body').locator('[data-device="mobile_small"]').click();
      await expect(size).toHaveValue('15');
      await page.locator('.wp-full-overlay-footer .devices button[data-device="mobile"]').click();
      await expect(page.locator('#customize-preview')).not.toHaveAttribute('data-wpe-kit-preview', 'mobile_small');
      await expect.poll(() => page.evaluate(() => window.wp.customize.previewedDevice.get())).toBe('mobile');
      await page.locator('.wp-full-overlay-footer .devices button[data-device="desktop"]').click();
      await expandSection('breakpoints');
      const phoneEnabled = breakpoint.getByRole('switch', { name: 'Phone', exact: true });
      await expect(phoneEnabled).toBeChecked();
      await expect.poll(async () => {
        const box = await phoneEnabled.boundingBox();
        const sidebar = await page.locator('#customize-controls').boundingBox();
        return Boolean(box && sidebar && box.x >= sidebar.x && box.x + box.width <= sidebar.x + sidebar.width);
      }).toBe(true);
      await phoneEnabled.uncheck();
      await expect(phoneEnabled).not.toBeChecked();
      await expect.poll(() => page.evaluate((id) => {
        const value = window.wp.customize(id).get();
        return (typeof value === 'string' ? JSON.parse(value) : value).mobile.on;
      }, setting('breakpoints'))).toBe(false);
      await page.locator('.wp-full-overlay-footer .devices button[data-device="mobile"]').click();
      await expect.poll(() => page.evaluate(() => window.wp.customize.previewedDevice.get())).toBe('desktop');
      await expect(page.locator('#customize-preview')).not.toHaveAttribute('data-wpe-kit-preview', 'mobile');
      // Keep Phone explicitly disabled through publish and reload.
      await expect(phoneEnabled).not.toBeChecked();
      await expandSection('size_body');
      await size.fill('19');
      await expect.poll(() => page.evaluate((id) => window.wp.customize(id).get(), setting('size_body'))).toMatch(/19/);
      await expandSection('btn_bg');
      const states = page.locator('.wpe-sitekit-state-tabs').getByRole('tablist', { name: 'State' });
      const normal = states.getByRole('tab', { name: 'Normal', exact: true });
      await expect(normal).toBeVisible();
      await expect(normal).toHaveAttribute('aria-selected', 'true');
      const controlledIds = (await normal.getAttribute('aria-controls')).split(' ');
      expect(controlledIds).toContain(await control('btn_bg').locator('xpath=ancestor::li[contains(@class,"customize-control")]').getAttribute('id'));
      expect(await states.evaluate((bar) => bar.scrollWidth <= bar.clientWidth)).toBe(true);
      await expect(control('btn_bg')).toBeVisible();
      await expect(control('btn_hover_bg')).toBeHidden();
      await normal.focus();
      await normal.press('ArrowRight');
      await expect(states.getByRole('tab', { name: 'Hover', exact: true })).toBeFocused();
      await expect(control('btn_bg')).toBeHidden();
      const hover = control('btn_hover_bg').locator('.wpec-color__hex');
      await expect(hover).toBeVisible();
      await hover.fill('#567890');
      await hover.blur();
      await states.getByRole('tab', { name: 'Focus', exact: true }).click();
      const focus = control('btn_focus_bg').locator('.wpec-color__hex');
      await expect(focus).toBeVisible();
      await focus.fill('#654321');
      await focus.blur();
      await states.getByRole('tab', { name: 'Disabled', exact: true }).click();
      await expect(control('btn_disabled_bg')).toBeVisible();
      await expect(control('btn_focus_bg')).toBeHidden();
      expect(stored().values.btn_hover_bg).toBeUndefined();
      await expect(page.locator('#save')).toBeEnabled();
      await page.locator('#save').click();
      await expect.poll(() => stored().values.color_primary, { timeout: 30000 }).toBe('#345678');
      const values = stored().values;
      expect(values.color_secondary).toBe('#789abc');
      expect(JSON.stringify(values.size_body)).toContain('19');
      expect(JSON.stringify(values.size_body.mobile_small)).toContain('15');
      expect(values.breakpoints.mobile_small).toEqual({ on: true, w: 420 });
      expect(values.breakpoints.mobile_tiny.on).toBe(true);
      expect(JSON.stringify(values.size_body.mobile_tiny)).toContain('12');
      expect(values.breakpoints.mobile.on).toBe(false);
      expect(values.btn_hover_bg).toBe('#567890');
      expect(values.btn_focus_bg).toBe('#654321');
      expect(run('echo base64_encode(wp_json_encode(get_theme_mod("wpessential_site", null)));')).toBe(legacy);
      await openAdmin(page, 'wpessential-site-kit&group=colors');
      await expect(adminField.locator('.wpec-color__hex')).toHaveValue('#345678');
      await openAdmin(page, 'wpessential-site-kit&group=layout');
      const adminPhone = page.locator('#wpe-sk-layout').getByRole('switch', { name: 'Phone', exact: true });
      await expect(adminPhone).not.toBeChecked();
      await adminPhone.check();
      await page.locator('#wpe-sk-layout').getByRole('button', { name: 'Save changes', exact: true }).click();
      await expect.poll(() => stored().values.breakpoints.mobile.on).toBe(true);
      await openAdmin(page, 'wpessential-site-kit&group=type');
      const adminSize = page.locator('.wpec').filter({ has: page.locator('input[name="values[size_body]"]') });
      await expect(adminSize.locator('.wpec-range__num')).toHaveValue('19');
      await openAdmin(page, 'wpessential-site-kit&group=button');
      const adminStates = page.locator('#wpe-sk-button').getByRole('tablist', { name: 'State' });
      const hoverTab = adminStates.getByRole('tab', { name: 'Hover', exact: true });
      const hoverIds = (await hoverTab.getAttribute('aria-controls')).split(' ');
      expect(await page.evaluate((ids) => ids.every((id) => Boolean(document.getElementById(id))), hoverIds)).toBe(true);
      expect(await adminStates.evaluate((bar) => bar.scrollWidth <= bar.clientWidth)).toBe(true);
      await hoverTab.click();
      await expect(page.locator('#wpe-sk-button .wpec').filter({ has: page.locator('input[name="values[btn_hover_bg]"]') }).locator('.wpec-color__hex')).toHaveValue('#567890');
      await adminStates.getByRole('tab', { name: 'Focus', exact: true }).click();
      await expect(page.locator('#wpe-sk-button .wpec').filter({ has: page.locator('input[name="values[btn_focus_bg]"]') }).locator('.wpec-color__hex')).toHaveValue('#654321');
      await openCustomizer('color_primary');
      await expect(control('color_primary').locator('.wpec-color__hex')).toHaveValue('#345678');
      await control('color_primary').getByRole('button', { name: /Reset .* to the theme default/ }).click();
      await expect(page.locator('#save')).toBeEnabled();
      await page.locator('#save').click();
      await expect.poll(() => stored().values.color_primary ?? '', { timeout: 30000 }).toBe('');
      expect(stored().values.color_secondary).toBe('#789abc');
    });
    await audit('site-kit', 'other-screen edits prompt a refresh in Customizer and admin', async () => {
      await openCustomizer('color_primary');
      run(' $kit = get_option("wpessential_site_kit", []); $kit["values"]["color_primary"] = "#112233"; update_option("wpessential_site_kit", $kit); echo "changed";');
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      const notice = page.locator('.wpe-sitekit-sync-notice');
      await expect(notice).toContainText('Refresh before saving');
      await notice.getByRole('button', { name: 'Refresh now' }).click();
      await expect(control('color_primary').locator('.wpec-color__hex')).toHaveValue('#112233');

      await openAdmin(page, 'wpessential-site-kit&group=colors');
      run(' $kit = get_option("wpessential_site_kit", []); $kit["values"]["color_primary"] = "#445566"; update_option("wpessential_site_kit", $kit); echo "changed";');
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await expect(notice).toContainText('Refresh before saving');
      await notice.getByRole('button', { name: 'Refresh now' }).click();
      const adminPrimary = page.locator('#wpe-sk-colors .wpec').filter({ has: page.locator('input[name="values[color_primary]"]') });
      await expect(adminPrimary.locator('.wpec-color__hex')).toHaveValue('#445566');
    });
  } finally {
    run(' $old = json_decode(base64_decode("' + backup + '"), true); if ($old === null) { delete_option("wpessential_site_kit"); } else { update_option("wpessential_site_kit", $old); } wp_clean_theme_json_cache(); echo "restored";');
    if (!wasOn) await setModule(page, 'site-kit', false);
  }
});

test('Site Tools Kit: token and button parity inside paired theme editor iframe', async ({ page }) => {
  test.skip(process.env.WPE_E2E_THEME_PAIR !== '1', 'Requires the pinned companion theme fixture.');
  const run = (code) => wp('--user=admin eval \'eval(base64_decode("' + Buffer.from(code).toString('base64') + '"));\'').trim().split('\n').at(-1);
  const originalTheme = run('echo get_stylesheet();');
  const kitBackup = run('echo base64_encode(wp_json_encode(get_option("wpessential_site_kit", null)));');
  await openAdmin(page, 'wpessential-module-site-kit');
  const wasOn = (await toggle(page).getAttribute('aria-checked')) === 'true';
  if (!wasOn) await setModule(page, 'site-kit', true);
  let postId = 0;

  try {
    wp('theme activate hi-wpessential');
    await page.goto(BASE + '/wp-admin/index.php', { waitUntil: 'load' });
    if (new URL(page.url()).searchParams.get('page') === 'wpessential-demos') {
      const close = page.locator('.wpe-ui-demowiz__close[aria-label="Close"]');
      const unavailable = page.getByRole('heading', { name: 'The demo library is unreachable', exact: true });
      await expect(close.or(unavailable).first()).toBeVisible();
      if (await close.isVisible()) await close.click();
    }
    run('$store = new \\WPEssential\\Modules\\SiteKit\\SiteKitStore(); $store->update(["color_primary"=>"#123456","btn_variant_primary_bg"=>"#123456","btn_variant_primary_text"=>"#ffffff","btn_padding"=>["desktop"=>["top"=>10,"right"=>20,"bottom"=>10,"left"=>20,"unit"=>"px"]]]);');
    const rawContent = '<!-- wp:wpessential/button ' + JSON.stringify({ text: 'WP12 parity button', variant: 'primary', size: 'sm', url: '#wp12' }) + ' /-->';
    const encoded = Buffer.from(rawContent).toString('base64');
    postId = Number(run('$content = base64_decode("' + encoded + '"); $id = wp_insert_post(["post_title"=>"WP12 editor parity","post_type"=>"page","post_status"=>"publish","post_content"=>$content], true); if (is_wp_error($id)) { throw new \\RuntimeException($id->get_error_message()); } echo $id;'));
    expect(postId).toBeGreaterThan(0);

    await page.goto(BASE + '/wp-admin/post.php?post=' + postId + '&action=edit', { waitUntil: 'load' });
    await page.waitForFunction(() => window.wp?.data && window.wp.blocks.getBlockType('wpessential/button'));
    const welcome = page.getByRole('dialog', { name: 'Welcome to the editor' });
    if (await welcome.count()) await welcome.getByRole('button', { name: 'Close', exact: true }).click();
    const frame = page.frameLocator('iframe[name="editor-canvas"]');
    const editorButton = frame.locator('.wpe-button__link').filter({ hasText: 'WP12 parity button' });
    await expect(editorButton).toHaveCSS('padding', '10px 20px');
    await expect(editorButton).toHaveCSS('background-color', 'rgb(18, 52, 86)');
    const editorPrimary = await frame.locator('body').evaluate((body) => getComputedStyle(body).getPropertyValue('--wp--preset--color--primary').trim());
    expect(editorPrimary).toBe('#123456');

    const frontend = await page.context().newPage();
    try {
      await frontend.goto(BASE + '/?page_id=' + postId, { waitUntil: 'load' });
      const frontendButton = frontend.locator('.wpe-button__link').filter({ hasText: 'WP12 parity button' });
      await expect(frontendButton).toHaveCSS('padding', '10px 20px');
      await expect(frontendButton).toHaveCSS('background-color', 'rgb(18, 52, 86)');
      const frontendPrimary = await frontend.locator('body').evaluate((body) => getComputedStyle(body).getPropertyValue('--wp--preset--color--primary').trim());
      expect(frontendPrimary).toBe(editorPrimary);
    } finally {
      await frontend.close();
    }
  } finally {
    if (postId) run('wp_delete_post(' + postId + ', true);');
    run('if (json_decode(base64_decode("' + kitBackup + '"), true) === null) { delete_option("wpessential_site_kit"); } else { update_option("wpessential_site_kit", json_decode(base64_decode("' + kitBackup + '"), true)); } wp_clean_theme_json_cache();');
    if (originalTheme !== 'hi-wpessential') wp('theme activate ' + originalTheme);
    if (!wasOn) await setModule(page, 'site-kit', false);
  }
});

test('WP12: companion theme pattern styles match in editor iframe and frontend', async ({ page }) => {
  test.skip(process.env.WPE_E2E_THEME_PAIR !== '1', 'Requires the pinned companion theme fixture.');
  const run = (code) => wp('--user=admin eval \'eval(base64_decode("' + Buffer.from(code).toString('base64') + '"));\'').trim().split('\n').at(-1);
  const originalTheme = run('echo get_stylesheet();');
  const kitBackup = run('echo base64_encode(wp_json_encode(get_option("wpessential_site_kit", null)));');
  await openAdmin(page, 'wpessential-module-site-kit');
  const wasOn = (await toggle(page).getAttribute('aria-checked')) === 'true';
  if (!wasOn) await setModule(page, 'site-kit', true);
  let postId = 0;

  try {
    wp('theme activate hi-wpessential');
    expect(run('echo get_stylesheet();')).toBe('hi-wpessential');
    await page.goto(BASE + '/wp-admin/index.php', { waitUntil: 'load' });
    if (new URL(page.url()).searchParams.get('page') === 'wpessential-demos') {
      const close = page.locator('.wpe-ui-demowiz__close[aria-label="Close"]');
      const unavailable = page.getByRole('heading', { name: 'The demo library is unreachable', exact: true });
      await expect(close.or(unavailable).first()).toBeVisible();
      if (await close.isVisible()) await close.click();
    }
    run('$store = new \\WPEssential\\Modules\\SiteKit\\SiteKitStore(); $store->update(["color_primary"=>"#123456"]);');
    const pattern = run('$pattern = WP_Block_Patterns_Registry::get_instance()->get_registered("wpessential/blog-hero"); if (!is_array($pattern) || empty($pattern["content"])) { throw new \\RuntimeException("Paired blog hero pattern is not registered"); } echo base64_encode($pattern["content"]);');
    const patternContent = Buffer.from(pattern, 'base64').toString('utf8');
    expect(patternContent).toContain('wpe-page-hero');
    postId = Number(run('$id = wp_insert_post(["post_title"=>"WP12 pattern parity","post_type"=>"page","post_status"=>"publish","post_content"=>base64_decode("' + Buffer.from(patternContent).toString('base64') + '")], true); if (is_wp_error($id)) { throw new \\RuntimeException($id->get_error_message()); } echo $id;'));
    expect(postId).toBeGreaterThan(0);

    await page.goto(BASE + '/wp-admin/post.php?post=' + postId + '&action=edit', { waitUntil: 'load' });
    await page.waitForFunction(() => window.wp?.data && window.wp.blocks.getBlockType('wpessential/container'));
    const welcome = page.getByRole('dialog', { name: 'Welcome to the editor' });
    if (await welcome.count()) await welcome.getByRole('button', { name: 'Close', exact: true }).click();
    const editor = page.frameLocator('iframe[name="editor-canvas"]');
    await expect(editor.locator('.wpe-page-hero h1')).toHaveText('Blog');
    const readPatternStyles = async (scope) => scope.locator('.wpe-page-hero').evaluate((hero) => {
      const heading = hero.querySelector('h1');
      const lead = hero.querySelector('.is-style-wpe-lead');
      const heroStyle = getComputedStyle(hero);
      const headingStyle = getComputedStyle(heading);
      const leadStyle = getComputedStyle(lead);
      return {
        heroBackground: heroStyle.backgroundColor,
        heroPaddingTop: heroStyle.paddingTop,
        heroPaddingBottom: heroStyle.paddingBottom,
        headingFont: headingStyle.fontFamily,
        headingSize: headingStyle.fontSize,
        headingLineHeight: headingStyle.lineHeight,
        headingColor: headingStyle.color,
        leadFont: leadStyle.fontFamily,
        leadSize: leadStyle.fontSize,
        leadLineHeight: leadStyle.lineHeight,
        leadColor: leadStyle.color,
        primary: getComputedStyle(document.body).getPropertyValue('--wp--preset--color--primary').trim(),
      };
    });
    const editorStyles = await readPatternStyles(editor);
    const editorViewportWidth = await editor.locator('body').evaluate((body) => body.ownerDocument.documentElement.clientWidth);

    const frontend = await page.context().newPage();
    try {
      await frontend.setViewportSize({ width: editorViewportWidth, height: 900 });
      await frontend.goto(BASE + '/?page_id=' + postId, { waitUntil: 'load' });
      await expect(frontend.locator('.wpe-page-hero h1')).toHaveText('Blog');
      const frontendStyles = await readPatternStyles(frontend);
      expect(frontendStyles).toEqual(editorStyles);
      expect(editorStyles.primary).toBe('#123456');
    } finally {
      await frontend.close();
    }
  } finally {
    if (postId) run('wp_delete_post(' + postId + ', true);');
    run('if (json_decode(base64_decode("' + kitBackup + '"), true) === null) { delete_option("wpessential_site_kit"); } else { update_option("wpessential_site_kit", json_decode(base64_decode("' + kitBackup + '"), true)); } wp_clean_theme_json_cache();');
    if (originalTheme !== 'hi-wpessential') wp('theme activate ' + originalTheme);
    if (!wasOn) await setModule(page, 'site-kit', false);
  }
});

test('Site Tools Kit: paired Hi WPEssential palette and scalar handoff and fallback', async ({ page, audit }) => {
  test.skip(process.env.WPE_E2E_THEME_PAIR !== '1', 'Requires the pinned companion theme fixture.');
  await openAdmin(page, 'wpessential-module-site-kit');
  const wasOn = (await toggle(page).getAttribute('aria-checked')) === 'true';
  const run = (code) => wp('--user=admin eval \'eval(base64_decode("' + Buffer.from(code).toString('base64') + '"));\'').trim().split('\n').at(-1);
  const originalTheme = run('echo get_stylesheet();');
  const backup = run('echo base64_encode(wp_json_encode(get_option("wpessential_site_kit", null)));');
  const read = () => JSON.parse(run('echo wp_json_encode(["legacy"=>get_theme_mod("wpessential_site", []),"handed"=>get_theme_mod("wpessential_site_kit_palette_handoff", []),"effective"=>wpessential_site_values(),"canonical"=>get_option("wpessential_site_kit", [])]);'));
  let themeBackup = '';
  try {
    wp('theme activate hi-wpessential');
    expect(run('echo get_template();')).toBe('hi-wpessential');
    themeBackup = run('echo base64_encode(wp_json_encode(get_theme_mods()));');
    // First admin request after a theme switch can open the one-time Base demo
    // onboarding wizard. Consume that redirect without importing a demo.
    await page.goto(BASE + '/wp-admin/index.php', { waitUntil: 'load' });
    if (new URL(page.url()).searchParams.get('page') === 'wpessential-demos') {
      const close = page.locator('.wpe-ui-demowiz__close[aria-label="Close"]');
      const unavailable = page.getByRole('heading', { name: 'The demo library is unreachable', exact: true });
      await expect(close.or(unavailable).first()).toBeVisible();
      if (await close.isVisible()) {
        await close.click();
        await expect(close).not.toBeVisible();
      } else {
        await expect(unavailable).toBeVisible();
      }
    }
    await openAdmin(page, 'wpessential-module-site-kit');
    await expect(toggle(page)).toBeVisible();
    if (!wasOn) await setModule(page, 'site-kit', true);
    await audit('site-kit', 'paired theme retains legacy data and delegates compatible settings', async () => {
      run('set_theme_mod("wpessential_site", ["color_primary"=>"#aabbcc","color_secondary"=>"#112233","font_body"=>"Inter","font_heading"=>"google:Roboto","font_mono"=>"Georgia","fonts_extra"=>"Roboto|Inter","fonts_delivery"=>"google","btn_radius"=>"0","field_radius"=>"12","radius_md"=>"999","breakpoints"=>"768|560|360|320","menu_gap"=>wp_json_encode(["360"=>"12","320"=>"8"]),"section_space"=>wp_json_encode(["360"=>"48","320"=>"32"])]); remove_theme_mod("wpessential_site_kit_palette_handoff"); update_option("wpessential_site_kit", ["version"=>1,"values"=>["color_primary"=>"#123456","field_radius"=>8,"fonts_delivery"=>"google","font_mono"=>"theme:missing-font"]]); wp_clean_theme_json_cache(); echo "ready";');
      const original = read().legacy;
      expect(read().effective.color_secondary).toBe('#112233');
      await openAdmin(page, 'wpessential-site-kit&group=colors');
      await expect(page).toHaveURL(/page=wpessential-site-kit&group=colors/);
      await expect(page.locator('#wpe-sk-colors')).toBeVisible();
      await expect(page.locator('[data-wpe-legacy-breakpoint-review="responsive_values"]')).toBeVisible();
      expect(run('remove_all_filters("wpessential_site_kit_handoff_contract"); echo \\WPEssential\\Modules\\SiteKit\\SiteKitLegacyPreview::supported() ? "yes" : "no";')).toBe('no');
      const transfer = page.getByRole('button', { name: 'Transfer compatible legacy settings', exact: true });
      await expect(transfer).toBeVisible();
      const navigation = page.waitForEvent('load');
      await transfer.click();
      await navigation;
      const migrated = read();
      expect(migrated.legacy).toEqual(original);
      expect(migrated.canonical.values.breakpoints.mobile_small).toEqual({on: true, w: 479});
      expect(migrated.canonical.values.breakpoints.mobile_tiny).toEqual({on: true, w: 359});
      expect(migrated.effective.breakpoints).toBeUndefined();
      expect(migrated.handed).toContain('breakpoints');
      expect(migrated.effective.menu_gap).toBeUndefined();
      expect(migrated.canonical.values.menu_gap).toEqual({mobile_small: 12, mobile_tiny: 8});
      expect(migrated.handed).toContain('menu_gap');
      expect(migrated.effective.section_space).toBe(original.section_space);
      expect(run('echo get_theme_mod("wpessential_site_kit_breakpoint_mobile_key");')).toBe('560');
      const legacyCSS = () => run('echo wpessential_site_controls_css(wpessential_site_values());');
      expect(legacyCSS()).toContain('@media (max-width: 479px)');
      expect(legacyCSS()).toContain('@media (max-width: 359px)');
      const kitCSS = () => run('echo \\WPEssential\\Modules\\SiteKit\\SiteKitCompiler::css(get_option("wpessential_site_kit")["values"]);');
      expect(kitCSS()).toContain('gap:12px');
      expect(kitCSS()).toContain('gap:8px');
      expect(migrated.canonical.values.color_primary).toBe('#123456');
      expect(migrated.canonical.values.color_secondary).toBe('#112233');
      expect(migrated.handed).toEqual(expect.arrayContaining(['color_primary', 'color_secondary', 'btn_radius', 'field_radius']));
      expect(migrated.canonical.values.btn_radius).toBe(0);
      expect(migrated.canonical.values.field_radius).toBe(8);
      expect(migrated.effective.btn_radius).toBeUndefined();
      expect(migrated.effective.field_radius).toBeUndefined();
      expect(migrated.handed).not.toContain('radius_md');
      expect(migrated.effective.radius_md).toBe('999');
      expect(migrated.effective.color_primary).toBeUndefined();
      expect(migrated.effective.color_secondary).toBeUndefined();
      expect(migrated.effective.font_body).toBeUndefined();
      expect(migrated.legacy.font_body).toBe('Inter');
      expect(migrated.canonical.values.font_body).toBe('theme:hi-wpessential-inter');
      expect(migrated.handed).toContain('font_body');
      expect(migrated.canonical.values.font_heading).toBe('google:Roboto');
      expect(migrated.canonical.values.fonts_extra).toBe('Roboto|Inter');
      expect(migrated.effective.font_heading).toBeUndefined();
      expect(migrated.effective.fonts_extra).toBeUndefined();
      expect(migrated.effective.fonts_delivery).toBe('google');
      expect(migrated.handed).toEqual(expect.arrayContaining(['font_heading', 'fonts_extra']));
      expect(migrated.handed).not.toContain('fonts_delivery');
      expect(migrated.handed).not.toContain('font_mono');
      expect(migrated.effective.font_mono).toBe('Georgia');
      expect(migrated.canonical.values.font_mono).toBe('theme:missing-font');
      const compiledFonts = JSON.parse(run('echo wp_json_encode(wp_get_global_settings(["typography","fontFamilies"]));'));
      const allFonts = Object.values(compiledFonts).flat();
      expect(allFonts.find((font) => font.slug === 'hi-wpessential-inter')?.fontFamily).toBe('Inter, system-ui, sans-serif');
      await openCustomizerSection(page, 'size_body');
      const pairedSize = page.locator('[data-wpe-setting="wpessential_site_kit[values][size_body]"]');
      await expect(pairedSize).toBeVisible();
      const themeFontRefs = await page.locator('#wpe-controls-config').evaluate((node) => JSON.parse(node.textContent).themeFonts.map((font) => font.value));
      expect(new Set(themeFontRefs).size).toBe(themeFontRefs.length);
      await page.evaluate(() => window.wpeControls.setDevice('360'));
      const preview = page.locator('#customize-preview');
      await expect(preview).toHaveClass(/wpe-c-preview-sized/);
      await pairedSize.locator('.wpec-devices__trigger').click();
      await pairedSize.locator('[data-device="tablet"]').click();
      await expect(preview).toHaveAttribute('data-wpe-kit-preview', 'tablet');
      await expect(preview).not.toHaveClass(/wpe-c-preview-sized/);
      await page.evaluate(() => window.wpeControls.setDevice('320'));
      await expect(preview).not.toHaveAttribute('data-wpe-kit-preview', 'tablet');
      await expect(preview).toHaveClass(/wpe-c-preview-sized/);
      await page.locator('.wp-full-overlay-footer .devices button[data-device="desktop"]').click();
      await expect(preview).not.toHaveClass(/wpe-c-preview-sized/);
      await page.locator('.wp-full-overlay-footer .devices button[data-device="mobile"]').click();
      await expect.poll(() => page.evaluate(() => window.wp.customize.previewedDevice.get())).toBe('mobile');
      await expect(preview).not.toHaveClass(/wpe-c-preview-sized/);
      await openCustomizerSection(page, 'breakpoints');
      const bpControl = page.locator('[data-wpe-setting="wpessential_site_kit[values][breakpoints]"]');
      const tinyWidth = bpControl.getByRole('spinbutton', {name: 'Smallest phone width', exact: true});
      await expect(tinyWidth).toBeVisible();
      await expect.poll(() => page.evaluate(() => Boolean(window.wp?.customize?.('wpessential_site[breakpoints]')))).toBe(false);
      await tinyWidth.fill('340');
      await tinyWidth.blur();
      await expect.poll(() => page.evaluate(() => window.wpeControls.breakpoints['320'].width)).toBe(340);
      expect(read().canonical.values.breakpoints.mobile_tiny.w).toBe(359);
      await page.locator('#save').click();
      await expect.poll(() => read().canonical.values.breakpoints.mobile_tiny.w).toBe(340);
      expect(legacyCSS()).toContain('@media (max-width: 340px)');
      expect(kitCSS()).toContain('@media (max-width: 340px)');
      expect(read().canonical.values.menu_gap).toEqual({mobile_small: 12, mobile_tiny: 8});
      expect(read().legacy).toEqual(original);
      await openCustomizerSection(page, 'btn_bg');
      const buttonSections = await page.evaluate(() => {
        const api = window.wp.customize;
        return ['btn_bg', 'btn_hover_bg', 'btn_focus_bg', 'btn_active_bg', 'btn_disabled_bg']
          .map((key) => api.control('wpessential_site_kit[values][' + key + ']').section());
      });
      expect(buttonSections).toEqual(Array(5).fill('wpessential_site_button'));
      expect(await page.evaluate(() => Boolean(window.wp.customize.section('wpessential_site_kit_button')))).toBe(false);
      const states = page.locator('.wpe-sitekit-state-tabs').getByRole('tablist', { name: 'State' });
      await expect(states.getByRole('tab')).toHaveCount(5);
      const focus = page.locator('[data-wpe-setting="wpessential_site_kit[values][btn_focus_bg]"]');
      const hover = page.locator('[data-wpe-setting="wpessential_site_kit[values][btn_hover_bg]"]');
      const buttonSection = page.locator('#sub-accordion-section-wpessential_site_button');
      await expect(buttonSection.locator('.wpe-c-statebar')).toHaveCount(0);
      await expect(buttonSection.locator('[data-wpec-tab]')).toHaveCount(0);
      for (const [state, key] of [['Hover', 'btn_hover_bg'], ['Focus', 'btn_focus_bg'], ['Active', 'btn_active_bg'], ['Disabled', 'btn_disabled_bg'], ['Normal', 'btn_bg']]) {
        await states.getByRole('tab', { name: state, exact: true }).click();
        await expect(states.getByRole('tab', { name: state, exact: true })).toHaveAttribute('aria-selected', 'true');
        await expect(page.locator('[data-wpe-setting="wpessential_site_kit[values][' + key + ']"]')).toBeVisible();
      }
      await states.getByRole('tab', { name: 'Focus', exact: true }).click();
      await expect(focus).toBeVisible();
      await expect(hover).toBeHidden();
      await openCustomizerSection(page, 'color_secondary');
      const field = page.locator('[data-wpe-setting="wpessential_site_kit[values][color_secondary]"]');
      await expect(field.locator('.wpec-color__hex')).toHaveValue('#112233');
      await expect.poll(() => page.evaluate(() => Boolean(window.wp?.customize?.('wpessential_site[color_secondary]')))).toBe(false);
      await field.getByRole('button', { name: /Reset .* to the theme default/ }).click();
      await expect(page.locator('#save')).toBeEnabled();
      await page.locator('#save').click();
      await expect.poll(() => read().canonical.values.color_secondary ?? '', { timeout: 30000 }).toBe('');
      const reset = read();
      expect(reset.legacy).toEqual(original);
      expect(reset.effective.color_secondary).toBeUndefined();
      expect(reset.handed).toContain('color_secondary');
      await openCustomizerSection(page, 'size_body');
      const font = page.locator('[data-wpe-setting="wpessential_site_kit[values][font_body]"]');
      await expect(font).toBeVisible();
      await font.getByRole('button', { name: /Reset .* to the theme default/ }).click();
      await expect(page.locator('#save')).toBeEnabled();
      await page.locator('#save').click();
      await expect.poll(() => read().canonical.values.font_body ?? '', { timeout: 30000 }).toBe('');
      expect(read().handed).toContain('font_body');
      expect(read().effective.font_body).toBeUndefined();
      expect(read().legacy).toEqual(original);
      await setModule(page, 'site-kit', false);
      expect(read().effective.color_secondary).toBe('#112233');
      expect(read().effective.btn_radius).toBe('0');
      expect(read().effective.font_body).toBe('Inter');
      expect(read().effective.font_heading).toBe('google:Roboto');
      expect(read().effective.fonts_extra).toBe('Roboto|Inter');
      expect(read().effective.field_radius).toBe('12');
      expect(read().effective.breakpoints).toBe('768|560|360|320');
      expect(read().effective.menu_gap).toBe(original.menu_gap);
      expect(legacyCSS()).toContain('@media (max-width: 359px)');
      expect(legacyCSS()).not.toContain('@media (max-width: 340px)');
      expect(read().legacy).toEqual(original);
      await setModule(page, 'site-kit', true);
      expect(read().effective.color_secondary).toBeUndefined();
      expect(read().effective.font_body).toBeUndefined();
      expect(read().canonical.values.font_body).toBeUndefined();
      expect(read().effective.breakpoints).toBeUndefined();
      expect(read().effective.menu_gap).toBeUndefined();
      expect(legacyCSS()).toContain('@media (max-width: 340px)');
    });
    await audit('site-kit', 'paired local Google font handoff reuses only verified cache files', async () => {
      const cacheBackup = run('echo base64_encode(wp_json_encode([get_option("wpessential_fonts_local", null),get_option("wpessential_site_kit_fonts", null)]));');
      const fixture = run('$u=wp_get_upload_dir(); $d=trailingslashit($u["basedir"])."wpessential-fonts/inter"; $p=$d."/inter-normal-100-900-latin.woff2"; wp_mkdir_p($d); $created=!file_exists($p); if($created && !copy(get_theme_file_path("assets/fonts/inter-var.woff2"),$p)){throw new RuntimeException("font fixture copy failed");} echo $created ? "created" : "existing";');
      try {
        run('$u=wp_get_upload_dir(); $base=trailingslashit($u["baseurl"])."wpessential-fonts/"; $face=["fontFamily"=>"Inter","fontStyle"=>"normal","fontWeight"=>"100 900","fontDisplay"=>"swap","unicodeRange"=>"U+0000-00FF","src"=>[$base."inter/inter-normal-100-900-latin.woff2"]]; $bad=array_replace($face,["fontFamily"=>"Roboto","src"=>["https://example.invalid/roboto.woff2"]]); update_option("wpessential_fonts_local",["Inter"=>[$face],"Roboto"=>[$bad]]); update_option("wpessential_site_kit_fonts",[]); set_theme_mod("wpessential_site",["font_body"=>"google:Inter","font_heading"=>"google:Roboto","fonts_extra"=>"Inter|Roboto"]); remove_theme_mod("wpessential_site_kit_palette_handoff"); update_option("wpessential_site_kit",["version"=>1,"values"=>[]]); wp_clean_theme_json_cache(); echo "ready";');
        const localOriginal = read().legacy;
        await openAdmin(page, 'wpessential-site-kit&group=colors');
        const transfer = page.getByRole('button', { name: 'Transfer compatible legacy settings', exact: true });
        await expect(transfer).toBeVisible();
        const navigation = page.waitForEvent('load');
        await transfer.click();
        await navigation;
        const local = read();
        expect(local.legacy).toEqual(localOriginal);
        expect(local.canonical.values.font_body).toBe('google:Inter');
        expect(local.handed).toContain('font_body');
        expect(local.handed).not.toContain('font_heading');
        expect(local.handed).not.toContain('fonts_extra');
        expect(local.effective.font_heading).toBe('google:Roboto');
        expect(local.effective.fonts_extra).toBe('Inter|Roboto');
        const caches = JSON.parse(run('echo wp_json_encode([get_option("wpessential_fonts_local"),get_option("wpessential_site_kit_fonts")]);'));
        expect(caches[1].Inter).toEqual(caches[0].Inter);
        expect(caches[1].Roboto).toBeUndefined();
        expect(JSON.parse(run('echo wp_json_encode(\\WPEssential\\Modules\\SiteKit\\SiteKitFonts::remote(["font_body"=>"google:Inter"]));'))).toEqual([]);
      } finally {
        run('$old=json_decode(base64_decode("' + cacheBackup + '"),true); foreach(["wpessential_fonts_local","wpessential_site_kit_fonts"] as $i=>$key){if($old[$i]===null){delete_option($key);}else{update_option($key,$old[$i]);}} echo "restored";');
        if (fixture === 'created') run('$u=wp_get_upload_dir(); $p=trailingslashit($u["basedir"])."wpessential-fonts/inter/inter-normal-100-900-latin.woff2"; wp_delete_file($p); echo "removed";');
      }
    });
  } finally {
    if (themeBackup) {
      run('$mods = json_decode(base64_decode("' + themeBackup + '"), true); update_option("theme_mods_" . get_stylesheet(), $mods); echo "restored";');
    }
    run('$old = json_decode(base64_decode("' + backup + '"), true); if ($old === null) { delete_option("wpessential_site_kit"); } else { update_option("wpessential_site_kit", $old); } wp_clean_theme_json_cache(); echo "restored";');
    if (originalTheme !== 'hi-wpessential') wp('theme activate ' + originalTheme);
    await setModule(page, 'site-kit', wasOn);
  }
});

test('Site Kit accessibility settings persist and affect the demo page', async ({ page, audit }) => {
  await openAdmin(page, 'wpessential-module-site-kit');
  const active = (await toggle(page).getAttribute('aria-checked')) === 'true';
  if (!active) await setModule(page, 'site-kit', true);
  const open = () => openAdmin(page, 'wpessential-site-kit&group=a11y');
  const form = page.locator('#wpe-sk-a11y form');
  const keys = ['enabled', 'focus', 'skip', 'reduced', 'underline', 'contrast'];
  const field = key => form.locator('[name="values[a11y_' + key + ']"]');
  const save = async values => {
    for (const [i, key] of keys.entries()) {
      await field(key).evaluate((node, value) => {
        node.value = value;
        node.dispatchEvent(new Event('change', { bubbles: true }));
      }, values[i]);
    }
    await Promise.all([page.waitForEvent('load'), form.evaluate(node => HTMLFormElement.prototype.submit.call(node))]);
    await open();
  };
  await open();
  const original = await Promise.all(keys.map(key => field(key).inputValue()));
  const demo = await page.context().newPage();
  try {
    await audit('site-kit', 'enable and disable five accessibility preferences', async () => {
      const inspectDemo = async state => {
        await demo.goto(BASE + '/');
        await demo.evaluate(() => document.fonts.ready);
        const report = await new AxeBuilder({ page: demo })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
        const info = test.info();
        await info.attach('demo-' + state + '.png', { body: await demo.screenshot({ fullPage: true, animations: 'disabled' }), contentType: 'image/png' });
        await info.attach('wcag-' + state + '.json', {
          body: JSON.stringify({ violations: report.violations, incomplete: report.incomplete, passed: report.passes.map(rule => rule.id) }),
          contentType: 'application/json'
        });
        return report.violations.flatMap(rule => rule.nodes
          .filter(node => ['serious', 'critical'].includes(node.impact ?? rule.impact))
          .map(node => JSON.stringify([rule.id, node.target])));
      };
      await demo.emulateMedia({ reducedMotion: 'reduce' });
      await save(keys.map(() => ''));
      const baseline = new Set(await inspectDemo('disabled'));
      await save(keys.map(() => '1'));
      for (const key of keys) await expect(field(key)).toHaveValue('1');
      const enabled = await inspectDemo('enabled');
      expect(enabled.filter(finding => !baseline.has(finding))).toEqual([]);
      await expect(await demo.evaluate(() => document.getElementById('wpessential-site-kit-inline-css')?.textContent ?? '')).toContain('body :focus-visible');
      const root = demo.locator('main, [role="main"]').first();
      await expect(root).toBeAttached();
      await root.evaluate(main => {
        const p = document.createElement('p');
        const link = document.createElement('a');
        link.id = 'wpe-a11y-probe';
        link.href = '#wpe-a11y-probe';
        link.textContent = 'Read more about accessibility';
        p.append(link);
        main.append(p);
      });
      const link = demo.locator('#wpe-a11y-probe');
      await demo.keyboard.press('Tab');
      await link.focus();
      await expect(link).toHaveCSS('text-decoration-line', 'underline');
      await expect(link).toHaveCSS('color', 'rgb(0, 62, 128)');
      await expect(link).toHaveCSS('animation-name', 'none');
      await expect(link).toHaveCSS('outline-style', 'solid');
      const skip = demo.locator('a.wpe-skip-main:not([hidden]), a.skip-link[href^="#"], a.wp-block-skip-link[href^="#"]').first();
      await skip.focus();
      await expect(skip).toBeVisible();
      await demo.keyboard.press('Enter');
      await expect.poll(() => demo.evaluate(() => location.hash.length)).toBeGreaterThan(1);
      const report = await new AxeBuilder({ page: demo }).include('#wpe-a11y-probe').analyze();
      expect(report.violations.filter(v => ['serious', 'critical'].includes(v.impact))).toEqual([]);
      await save(keys.map(() => ''));
      await demo.reload();
      await expect(await demo.evaluate(() => document.getElementById('wpessential-site-kit-inline-css')?.textContent ?? '')).not.toContain('body :focus-visible');
    });
  } finally {
    await demo.close();
    await save(original);
    if (!active) await setModule(page, 'site-kit', false);
  }
});

test('CPT editor attaches notes to editor support without adding an invalid feature', async ({page})=>{
  await setModule(page, 'custom-post-types', true);
  await openAdmin(page, 'wpessential-cpt');
  const key = 'notes_' + Date.now();
  await page.getByRole('textbox',{name:'Plural name',exact:true}).fill('Notes Guides');
  await page.getByLabel('Post type key').fill(key);
  for(const selector of ['[data-wpessential-cpt-support="editor"]','[data-wpessential-cpt-editor-notes]']){
    await page.locator(selector).evaluate(input=>{if(!input.checked)input.click();});
  }
  await page.getByRole('button',{name:'Validate',exact:true}).click();
  const args=page.locator('[data-wpessential-cpt-effective-args]');
  await expect(args).toContainText('"notes": true');
  expect(JSON.parse(await args.textContent()).supports.editor.notes).toBe(true);
  // Read the real WordPress response before the editor follows its success redirect.
  let saved;
  await page.route('**/wp-admin/admin-ajax.php', async route => {
    const form = new URLSearchParams(route.request().postData() ?? '');
    if (form.get('type') !== 'cpt.save') return route.continue();
    const response = await route.fetch();
    saved = await response.json();
    await route.fulfill({response});
  });
  await page.locator('#wpessential-cpt-save').click();
  await page.waitForURL(/page=wpessential-post-types/);
  expect(saved.success).toBe(true);
  expect(saved.data.definition.payload.support_arguments.editor_notes).toBe(true);
  expect(saved.data.definition.payload.supports).not.toContain('editor_notes');
  await openAdmin(page, 'wpessential-cpt&definition=' + encodeURIComponent(saved.data.definition.id));
  await expect(page.locator('#wpessential-cpt-key')).toHaveValue(key);
  await expect(page.locator('[data-wpessential-cpt-editor-notes]')).toBeChecked();
  await page.reload();
  await expect(page.locator('[data-wpessential-cpt-editor-notes]')).toBeChecked();
});
