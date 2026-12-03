# Changelog entries

Every pull request must add one new Markdown file under `changelog/entries/`. Use a descriptive lowercase, hyphenated filename, a `#` heading, and at least one user-facing `-` bullet. Include migration or compatibility notes when they matter.

The `changelog` pull request check enforces this rule. Tagged `v*` releases collect every new entry since the previous reachable `v*` tag and add them to the GitHub release notes. The release build fails if it cannot collect entries. Entries remain in Git history, so each release includes only changes merged since the preceding tag.

## Incremental updates are mandatory

Every change, however small, must be recorded in a PR-owned Markdown entry under `changelog/entries/` in the same commit as the change. This includes UI adjustments, copy, configuration, documentation, tests, CI corrections, security fixes, refactors and compatibility changes. Create the entry on the first commit; append a specific bullet for each subsequent change while the PR is open. Never rely on the first entry, a PR description, commit message, or a later release note as a substitute. Before merge, reconcile the complete PR diff and incremental fixes against the entry; never edit entries already merged/released merely to record a new change. No exception for tiny or non-user-facing changes. Preserve truthful test/acceptance status.

The new-entry gate checks PR-level presence. On synchronization, `check-update` additionally requires every newly pushed non-merge PR commit to touch a PR-owned entry (base-integrated commits excluded). Reviewers must still verify the bullet actually describes the change; an automated presence check cannot prove semantic completeness. Do not rewrite published entries.
