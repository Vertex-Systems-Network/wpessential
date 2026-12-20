import { showJsonExport } from './export-preview';

type JsonObject = Record<string, unknown>;

/** Preserve the exact reviewed source for server-side hashes and revision checks. */
export function readTransfer( source: string, label = 'CPT UI' ): JsonObject {
	const data: unknown = JSON.parse( source );
	if ( !data || typeof data !== 'object' || Array.isArray( data ) ) {
		throw new Error( label + ' source must be one JSON object.' );
	}
	return data as JsonObject;
}

export function previewTransfer(
	trigger: HTMLButtonElement,
	options: Parameters<typeof showJsonExport>[1],
	source: string
): void {
	readTransfer( source, options.title );
	showJsonExport( trigger, options, source );
}
