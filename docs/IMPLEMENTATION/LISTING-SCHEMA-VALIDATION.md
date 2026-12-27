# Listing schema validation

`parseListingSchema(unknown)` validates V1 presentation data and returns detached allowlisted fields. It rejects unknown root/column properties, unsupported versions, empty/duplicate/unsafe identifiers, invalid labels, booleans and page sizes (1–100). Columns are bounded to 1–100. Custom Code calls it before using its configuration. Pro can use `window.wpessentialUi.parseListingSchema` when available, with compatible Free version detection.

This contract accepts only current listing presentation keys. Add new properties through a documented contract extension and tests. API adapters, callbacks, authorization and business data stay outside it. It does not authorize stored JSON execution or change persistence. Browser coverage added; execution pending.
