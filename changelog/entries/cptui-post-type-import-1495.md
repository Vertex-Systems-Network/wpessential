# CPT UI JSON compatibility import (T08 / #1495)

- Add a read-only CPT UI JSON import preview to the Custom Post Types list and a separate confirmed create-draft action. Accept one post type or a one-entry export map (maximum 256 KiB); never update or publish an existing definition.
- Map bounded identity, visibility, rewrite, archive, query, REST, supports, taxonomy and label settings; report unsupported fields and reject arbitrary executable callbacks/classes or internal-only fields. Map only exact native controller identities to registered IDs.
- Revalidate the unchanged source, canonical key ownership and permissions on commit; use the existing save pipeline and revision tracking. No source plugin execution or direct storage write.
- Add unit and disposable WordPress browser tests for read-only preview, rejected input, draft creation, collisions, confirmation and cleanup. Bulk multi-entry import and explicit no-supports semantics are not included in this bounded increment.

- Correct the import handler's multiline array declarations to satisfy WordPress Coding Standards (20 errors observed in Taxonomy Runtime 47180971638); retain all validation behavior and the checkpoint contract fix. Fresh CI required.
