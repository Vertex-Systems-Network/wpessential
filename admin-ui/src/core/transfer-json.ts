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

/** Only acknowledge the requested mutation after the server confirms its identity and state. */
export async function commitTransfer<T extends { id: string; status: string; revision?: number }>(
	send: () => Promise<T>, target?: { id: string; revision: number }
): Promise<T> {
	const saved = await send();
	const verified = target
		? saved.id === target.id && saved.revision === target.revision + 1
		: typeof saved.id === 'string' && saved.id.length > 0 && saved.status === 'draft';
	if ( !verified ) throw new Error( 'Import outcome uncertain. Reload the list before retrying.' );
	return saved;
}
