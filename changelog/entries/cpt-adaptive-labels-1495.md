# CPT adaptive label generation (T08 / #1495)

- Make the existing automatic-label setting authoritative in the CPT projector and runtime: generate labels from plural/singular names, or leave missing values to WordPress when off.
- Preserve explicit overrides (including values matching the generated text), expose generated/default/override states and reset controls, and respect hierarchy for parent labels.
- Keep generated text out of persisted overrides and align the PHP and editor templates. Existing definitions without the option now use the documented automatic default; explicit opt-out retains native WordPress defaults. No data migration.
- Add projector and browser regression coverage for opt-out, hierarchy, reset and explicit override behavior.
