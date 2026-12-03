# CPT UI JSON compatibility import (T08 / #1495)

- Add a read-only CPT UI JSON import preview to the Custom Post Types list and a separate confirmed create-draft action. Accept one post type or a one-entry export map (maximum 256 KiB); never update or publish an existing definition.
- Map bounded identity, visibility, rewrite, archive, query, REST, supports, taxonomy and label settings; report unsupported fields and reject arbitrary executable callbacks/classes or internal-only fields. Map only exact native controller identities to registered IDs.
- Revalidate the unchanged source, canonical key ownership and permissions on commit; use the existing save pipeline and revision tracking. No source plugin execution or direct storage write.
- Add unit and disposable WordPress browser tests for read-only preview, rejected input, draft creation, collisions, confirmation and cleanup. Bulk multi-entry import and explicit no-supports semantics are not included in this bounded increment.

- Correct the import handler's multiline array declarations to satisfy WordPress Coding Standards (20 errors observed in Taxonomy Runtime 47180971638); retain all validation behavior and the checkpoint contract fix. Fresh CI required.

- Correct the remaining module associative-array PHPCS error. Return a structured blocked preview with mapper-authored errors for invalid JSON or unsafe inputs; keep commit rejection and generic infrastructure error handling. Synchronize the real WordPress audit with editor enhancement before selecting Expert and explicitly assert the four provider inputs before saving, while retaining full persistence/export/CLI assertions. Regression based on failed runs 47182734967 and 47182735415.

- Correct three strict PHPStan findings after the module PHPCS gate passed: use the already validated string post-type key and remove the redundant null check after null coalescing. Retain key shape validation and rejection of unregistered controller classes (run 47186856155).
