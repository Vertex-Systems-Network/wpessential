<?php
/**
 * Contract for the secret vault.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Contracts;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use WPEssential\Platform\Secrets\SecretReference;
use WPEssential\Platform\Secrets\SensitiveValue;

/**
 * Stores, resolves, rotates and revokes secrets.
 */
interface SecretVaultInterface {

	/**
	 * Stores a secret.
	 *
	 * @param string                     $name           Secret name.
	 * @param int                        $ownerSurfaceId Surface that owns the secret.
	 * @param string                     $plaintext      Secret value.
	 * @param array<string, scalar|null> $metadata       Extra details stored with it.
	 * @return SecretReference A reference to the stored secret.
	 */
	public function store( string $name, int $ownerSurfaceId, string $plaintext, array $metadata = [] ): SecretReference;

	/**
	 * Reads a stored secret.
	 *
	 * @param SecretReference $reference Reference to the secret.
	 * @return SensitiveValue The secret value.
	 */
	public function resolve( SecretReference $reference ): SensitiveValue;

	/**
	 * Replaces the value of a secret.
	 *
	 * @param SecretReference $reference Reference to the secret.
	 * @param string          $plaintext New secret value.
	 * @return SecretReference A reference to the new value.
	 */
	public function rotate( SecretReference $reference, string $plaintext ): SecretReference;

	/**
	 * Revokes a secret.
	 *
	 * @param SecretReference $reference Reference to the secret.
	 * @return void
	 */
	public function revoke( SecretReference $reference ): void;
}
