# Custom Code editor and shared tools

- Choose status in Publishing, filter output by login state and schedule active snippets in UTC.
- Use enabled Site Kit devices and widths, language guidance, indentation, wrapper cleanup and completion suggestions.
- Import a new draft or export a saved revision through a module-specific JSON adapter. Add confirmed email delivery and recent revision metadata.
- Fit empty rows to visible columns and give source code a full-width editor.
- Verify full-width source layout, revision metadata, JSON download and email cancellation in the browser suite.
- Exercise the visible PHP editor, WordPress completions and tag normalization without executing PHP.
- Snapshot normalized CodeMirror content before teardown so changing language or saving cannot replace typed code with the initial textarea value.
- Bind one WordPress CodeMirror instance per language and synchronize edits on every change. Check both editor and textarea before saving.
