# Custom Code corrections and validation

- Check syntax with the PHP parser without executing snippets, and offer a final semicolon only if parsing succeeds after the fix.
- Preview and undo supported CSS and JavaScript corrections. Disable activation for storage-only languages.
- Verify a generated MIME email in WordPress tests without connecting to a mail server.
- Check the parsed token stream for mixed PHP and inline markup before reporting a valid snippet.
- Wait for CodeMirror input synchronization before checking and report changes made while parsing.
