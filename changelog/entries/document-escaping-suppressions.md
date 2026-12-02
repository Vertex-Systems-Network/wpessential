# Document escaping suppressions in taxonomy and post type overrides

- Security audit of the 200 `phpcs:ignore` suppressions found no unescaped output, missing nonce or capability check, or unsafe redirect. Add the missing justification to the 8 suppressions in the existing post type and taxonomy override screens.
