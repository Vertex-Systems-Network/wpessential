# CPT and Taxonomy lifecycle and capabilities

- Show WordPress as the source for built-in post types, add a working Duplicate action to bulk menus, and use state-specific Publish/Activate row actions.
- Add taxonomy REST Controller Class selection for registered providers and available custom controller classes; rename the capability section and add WordPress/custom capability selectors with role- and user-based grants.
- Preserve taxonomy assignment grants in the runtime and block standalone PHP exports that would omit these site-local permissions. Rename and place Defaults last.
- Validation: TypeScript typecheck, admin build, JS lint, and `git diff --check` pass. PHP and browser checks require exact-head CI.
- Follow-up: correct WordPress Coding Standards errors in the taxonomy editor schema and rerun the exact-head quality workflow.
- Follow-up: format the scoped capability runtime filter and complete its translator comment so the exact-head PHPCS gate can pass.
- Follow-up: populate the taxonomy capability selectors with capability names registered to WordPress roles, alongside each field default and custom entry.
- Follow-up: fix the taxonomy assignment class import, stale config PHPDoc, and core controller paths reported by PHPStan.
- Follow-up: retain unavailable REST controller providers as disabled choices, allow custom class selection, and require its class input.
- Follow-up: update taxonomy browser helpers for the renamed REST API, Capability Map, and Defaults panels; assert imported drafts expose the WordPress-style Publish action.
- Follow-up: match taxonomy panel headings exactly so REST API does not collide with REST API & editor in packaged browser tests.
- Follow-up: scope the exact match to the panel title element so summary count badges do not affect heading lookup.
- Follow-up: align taxonomy browser assertions with the Controller Class field and author custom capabilities through the explicit custom selector/input.
- Follow-up: reveal shared row actions on row hover/focus so actions remain clickable when a WordPress screen places them outside the name cell.
- Follow-up: restore the builder stylesheet as valid UTF-8 after the row-action selector update.
- Follow-up: update packaged browser assertions to match the Elements screen's current empty state and target custom capability inputs by their IDs.
- Follow-up: remove the broken Microsoft apt source from the ephemeral Ubuntu runner before Playwright dependency installation, then rerun the packaged browser gate.

- Follow-up: rerun all required checks after consolidating the browser workflow adjustment with its changelog note.

- Follow-up: align the Elements browser test with the registered 69-item kit and disambiguate capability default selectors.
