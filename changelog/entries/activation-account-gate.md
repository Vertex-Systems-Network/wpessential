# Dashboard after activation

- Redirect administrators to the WPEssential Dashboard after activating the Free plugin.
- Whenever the Dashboard is opened without a signed-in WPEssential account, blur its content area and show a blocking sign-in or registration dialog with a link to Account, including on existing plugin installations.
- Send signed-out visits to other WPEssential admin pages or app routes back to the Dashboard; keep Account available for login or registration.

- Repair the exact-head test failures: visit Docs before the Account screen, which validates and clears the seeded fake E2E token; explicitly activate the Elementor integration plugin declared by the wp-env fixture before running module audits that call its API. The product account gate behavior and plugin code are unchanged.

- The first fixture correction showed Elementor was not installed by wp-env in the audit container (`wp plugin activate elementor` returned “No plugins activated”). Make the workflow install and activate the exact integration ZIP source declared by its environment fixture before the audit.
- Keep the repository verification state’s active issue and PR identifiers in the single-PR format required by the timeout-resilience contract.
