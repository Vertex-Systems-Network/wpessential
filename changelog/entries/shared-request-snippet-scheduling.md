# Custom Code schedules and shared builder requests

- Add time zone conversion to the editor, preserve UTC storage and reject skipped or ambiguous local times.
- Render escaped shortcode label, site name and year tokens in HTML text, including portable PHP exports.
- Suggest document symbols and HTML tokens and extend supported CSS and JavaScript spelling corrections.
- Route builder and module AJAX calls through the same origin and envelope validation.
- Exercise schedule conversion and dynamic shortcode output in the WordPress suite.
- Fix the blocked local import confirmation, add capped JSON batch export and draft import, recheck name conflicts before writing and exercise repeat imports in WordPress.
- Add bounded AND/OR condition groups for public snippets, apply them in the runtime and PHP export, and cover the shortcode path.
- Preserve recent unconfirmed listing settings and resets on immediate navigation so stale user metadata cannot undo the reset.
- Return an explicit conflict result so the import dialog can identify the conflicting name without exposing exception text.
