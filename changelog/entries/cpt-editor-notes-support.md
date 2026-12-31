# CPT editor notes

- Keep editor_notes inside support_arguments instead of sending it as a standalone feature. Merge notes with validated editor provider settings and omit hidden notes when Editor support is off.
- Verify the returned save payload and open its definition ID directly so list pagination cannot obscure a successful save.
- Read the real AJAX response before forwarding it to the redirecting editor so Chromium retains the data for the save assertions.
- Check the saved response in Playground and exercise persistent edit and reload on the wp-env WordPress database.
