<?php
/**
 * Converts definitions to and from database rows.
 *
 * @package WPEssential\Core
 */

declare(strict_types=1);

namespace WPEssential\Platform\Definitions;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use JsonException;
use RuntimeException;

/**
 * Encodes a definition as a row and decodes it back, checking the payload checksum each way.
 */
final class DefinitionRowCodec {

	/**
	 * Encodes a definition as a database row.
	 *
	 * @param Definition $definition The definition.
	 * @return array<string, scalar|null> Column => value.
	 * @throws RuntimeException|JsonException When the checksum does not match the payload, or the payload cannot be encoded.
	 */
	public function encode( Definition $definition ): array {
		$checksum = $definition->checksum ?? $definition->computedChecksum();
		if ( ! hash_equals( $checksum, $definition->computedChecksum() ) ) {
			throw new RuntimeException( 'Definition checksum does not match canonical payload.' );
		}

		return [
			'id'               => $definition->id,
			'slug'             => $definition->slug,
			'type'             => $definition->type,
			'schema_version'   => $definition->schemaVersion,
			'owner_surface_id' => $definition->ownerSurfaceId,
			'status'           => $definition->status->value,
			'payload_json'     => json_encode( $definition->payload, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ),
			'revision'         => $definition->revision,
			'checksum'         => $checksum,
		];
	}

	/**
	 * Decodes a database row into a definition and verifies its checksum.
	 *
	 * @param array<string, scalar|null> $row          Column => value.
	 * @param list<string>               $dependencies UUIDs of the definitions it depends on.
	 * @return Definition The definition.
	 * @throws JsonException|RuntimeException When the payload is not valid JSON, is missing or not an array, or the checksum does not match.
	 */
	public function decode( array $row, array $dependencies = [] ): Definition {
		$payloadJson = $row['payload_json'] ?? null;
		if ( ! is_string( $payloadJson ) ) {
			throw new RuntimeException( 'Persisted definition payload_json is missing.' );
		}
		$payload = json_decode( $payloadJson, true, flags: JSON_THROW_ON_ERROR );
		if ( ! is_array( $payload ) ) {
			throw new RuntimeException( 'Persisted definition payload must decode to an object/array.' );
		}

		$definition = new Definition(
			id: (string) ( $row['id'] ?? '' ),
			slug: (string) ( $row['slug'] ?? '' ),
			type: (string) ( $row['type'] ?? '' ),
			schemaVersion: (int) ( $row['schema_version'] ?? 0 ),
			ownerSurfaceId: (int) ( $row['owner_surface_id'] ?? 0 ),
			status: DefinitionStatus::from( (string) ( $row['status'] ?? '' ) ),
			payload: $payload,
			revision: (int) ( $row['revision'] ?? 0 ),
			dependencies: $dependencies,
			checksum: (string) ( $row['checksum'] ?? '' ),
		);

		if ( ! hash_equals( $definition->checksum ?? '', $definition->computedChecksum() ) ) {
			throw new RuntimeException( 'Persisted definition checksum verification failed.' );
		}

		return $definition;
	}
}
