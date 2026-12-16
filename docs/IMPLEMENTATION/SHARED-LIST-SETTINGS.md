# Shared listing preferences

Pass columns and filters from listingOptions to enhanceTable with a unique table ID, settingsButton and settingsPanel. For example, perPage 7 and a select filter with visible false restore a custom page size of seven and a hidden filter.

Reset to Default removes only wpe-list-settings:<table id> from browser storage, restores schema visibility, pagination, scope and size, and returns to page one. Hidden filters are cleared. Required columns stay visible. Remote adapters cap page size with maxPerPage. Existing keys remain browser-local and do not isolate accounts on a shared browser.
