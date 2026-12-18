# Shared table bulk actions

- Synchronize partial selection and pending state across header and footer controls, including remote refreshes.
- Recheck action eligibility at dispatch, deduplicate IDs and prevent repeated submissions. Restore controls after rejected operations and report failure.
- Document the adapter contract and cover mixed selection, rejection and retry in the browser suite.
