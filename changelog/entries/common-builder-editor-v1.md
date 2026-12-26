# Common builder listing and editor API

- Share versioned listing, workspace, workflow, permissions and request helpers across registration builders, Custom Code, configured modules and the add-on interface.
- Guard unsaved edits during cancellation and screen changes. Keep record actions out of configured search and sorting.
- Forward module and per-record permissions to the configured editor and remount after in-place navigation.
- Add Playground coverage for typed drafts, disabled actions, saved rows, search, stale validation and public API behavior. Update integration guidance and progress notes.
- Enable UI-only and scoped dynamic mounts, register trusted controls, omit unauthorized creation markup, restrict read-only projections and retire detached settings drawers. Test repeated add-on mounts and read-only payloads.
- Keep the configured form inert while a discard decision is pending and use the same session entry point in Custom Code.
