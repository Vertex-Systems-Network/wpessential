# Custom Code resumable legacy import

- Add an explicit nonce-protected, capability-gated, bounded legacy snippet copy with per-site checkpoints, deterministic ID mapping, retry safety and source-digest verification.
- Preserve each original row; keep PHP and unknown-language snippets locked and inactive. The import does not switch the runtime source or remove legacy data.
- Require exact-head hosted PHP, WordPress persistence/security, package and governance checks before integration.
- PR #1700 opened; Changelog passed on the initial source head. A shared-state reconciliation commit updated the branch, so fresh exact-head checks are required before merge.
- Use valid repository IDs in legacy language and context tests; the affected fixtures used hyphens, which are deliberately normalized/remapped by the importer ID contract.
- Correct the WordPress Coding Standards array-layout violations identified by the hosted PHP Quality run; PHPStan passed and the hosted PHPUnit run exposed the invalid-ID test fixtures.
- Restore the complete repository README while keeping the current importer status and exact-head CI gate visible.
