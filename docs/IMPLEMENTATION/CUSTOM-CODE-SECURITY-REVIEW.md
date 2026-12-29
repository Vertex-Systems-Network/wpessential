# Custom Code review for #1601 and #1659

Keep server extensions in reviewed, version-controlled plugins through the Extension SDK under ADR-0004 and ADR-0193. Do not run arbitrary editor PHP or grant AI a server execution channel. Unknown languages and legacy PHP stay inert. Any new executor needs a separate architecture decision and recovery tests.

Export for review reads a saved client-side snippet and checks ID, language and revision. Only allowlisted fields leave the editor. Inspect files for secrets. Import as an inactive proposal, review the exact revision with a different authorized account and explicitly activate after approval. The proposal flag requests review and cannot authenticate the author. Never trust imported roles, actors or approval flags.

Require site-scoped capability, nonce and record checks on writes. Network scope needs separate authorization. Retain revision and actor metadata without logging source or credentials. AI may propose drafts only. Never automatically approve or publish suggestions.

Disable a suspect snippet and verify output stops. If admin access fails, deactivate the plugin before restoring a known good revision. Exercise recovery and kill switches on a disposable installation before any runtime expansion. This review does not certify recovery.
