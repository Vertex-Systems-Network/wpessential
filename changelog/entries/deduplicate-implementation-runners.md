# Deduplicate implementation runners and enforce pre-push standards

- Remove duplicate implementation branch push triggers from six workflows; retain pull request checks, main compatibility checks and manual or scheduled triggers.
- Require module and shared UI code to follow repository standards, relevant checks, documentation and changelog before the milestone push.
- Align the Architecture Guards security smoke contract with the PR-only workflow trigger.
- Validate the current PR commits after a branch rewrite, even when its previous head is not an ancestor; cover documented and undocumented rewrites in Python tests.
