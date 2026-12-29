# CPT REST controller provider policy (T08 / #1495)

- Add Advanced selectors for the native WordPress post, autosave and revision REST controllers and the late REST route registration setting.
- Store stable slot-specific provider IDs instead of accepting PHP classes; resolve the fixed native mapping only at registration, effective-arguments preview and PHP export.
- Preserve default behavior and stored selections while REST is disabled. Reject unknown IDs, wrong-slot IDs, raw controller classes, arbitrary callbacks and invalid late-route flags.
- Extend projector security and PHP export regression tests and the real WordPress editor save/reload/restore audit. No storage migration or new dependency; custom extension providers and structured support schemas remain separate work.

- Keep Wizard navigation consistent with the new REST controller section and assert the resolved controller classes and route-order flag directly via WP-CLI in the real WordPress browser audit.
