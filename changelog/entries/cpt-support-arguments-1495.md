### Added
- Added trusted plugin registered typed schemas for native CPT editor support arguments, with strict schema/value validation and editor controls for registered boolean, integer, string and enum settings.

### Security
- Support arguments reject unknown providers, fields, types and values; arbitrary maps, callbacks and executable descriptors are not accepted.

### Compatibility
- CPT definitions without `support_arguments` retain their existing `supports` list. No storage migration is required.
