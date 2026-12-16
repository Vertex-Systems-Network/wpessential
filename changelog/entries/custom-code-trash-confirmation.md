# Managed Custom Code Trash confirmation

The shared lifecycle dialog now accepts a module-specific confirmation message. Custom Code explains that managed records move directly to Trash, can be restored as drafts, and do not change legacy snippet execution. CPT and Taxonomy retain their current confirmation message and action behavior.

The confirmation remains a UI hint; the authenticated lifecycle endpoint still enforces nonce, capability, revision, lock and status checks. No data migration or runtime cutover.
