/** Seed an isolated Playground site as connected so admin-page audits can exercise gated screens. */
export function signedInAccountStep() {
	return {
		step: 'runPHP',
		code: "<?php require_once '/wordpress/wp-load.php'; update_option('wpessential_account', ['token' => 'e2e-test-token', 'user' => ['name' => 'E2E']]); delete_transient('wpessential_activation_redirect_1'); delete_transient('wpessential_activation_redirect_' . get_current_user_id()); ?>",
	};
}
