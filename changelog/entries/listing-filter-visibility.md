# Shared listing filters

- Prevent hidden date, range and select controls from silently filtering subsequent requests. Clear the stored date key when hiding On date.
- Return keyboard focus on drawer and calendar dismissal. Share date range clearing and test hide, reopen, reset and reload in the CPT listing.
- Normalize the drawer hidden state to a boolean and close the calendar without returning a value.
