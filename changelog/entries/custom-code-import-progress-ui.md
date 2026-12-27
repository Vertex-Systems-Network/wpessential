# Custom Code import progress UI

- Add an owner-visible, capability-gated import panel to the existing Custom Code screen.
- Keep preview read-only and expose only row counts plus checkpoint metadata; never return snippet source to the browser.
- Support explicit start, resume, source-drift restart, pause-after-current-batch and exact-row verification using bounded ten-row requests.
- Keep the legacy option as the active runtime source; no automatic import, production data change or code execution is included.
- Add focused service and WordPress E2E coverage for checkpoint status and the preview-only state.
- Reconcile PR tracking metadata to PR #1701 after the architecture smoke gate enforced the concrete active_pr contract.
