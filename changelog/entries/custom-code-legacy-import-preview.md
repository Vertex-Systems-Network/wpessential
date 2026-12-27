# Custom Code legacy import preflight

- Add a read-only preflight service for the existing Site Kit snippets option.
- Report stable source digest, row counts, code size, safe-language validation, inert PHP/unknown rows, duplicate/malformed identifiers, and payload serialization readiness without returning source code.
- Register the service in Custom Code without changing the legacy option, snippet tables, authoring UI, or frontend source.
- Update the Custom Code plan, schema record and README progress.

The resumable write importer, checkpoint state, cutover and rollback remain out of scope for this slice.

- Treat invalid supported-language rows as preserve-only during preflight; they do not make a serializable source structurally unimportable.

- Correct the preflight class namespace/import separators and align PHP declarations.

- Import the preflight class explicitly in the Custom Code module before registering the service.
