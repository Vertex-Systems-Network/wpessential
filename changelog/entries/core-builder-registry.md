# Configured builder controls and revision requests

- Resolve typed fields through a shared registry with a versioned registration event for trusted extensions. Reject duplicate keys and unknown explicit controls.
- Respect optional create and edit permissions on configured screens while retaining server authorization.
- Share concurrent CPT and Taxonomy revision reads and reject cross-origin builder requests. Keep save and restore independent.
- Cover extension registration and collisions in the configured builder browser test.
- Synchronize validated table settings to per-site user metadata using a capability and nonce checked WordPress form action with ordered writes and local fallback.
- Sanitize incoming preference strings before strict validation and format the localized settings according to WordPress standards.
