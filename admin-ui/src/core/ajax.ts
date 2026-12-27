// Shared client for the WPEssential AJAX gateway (Platform/WordPress/Ajax). One request contract:
// POST action, type, nonce, payload_json -> { success: true, data } | { success: false, error }.

export interface AjaxConfig {
	url: string;
	action: string;
	nonces: Record< string, string >;
}

export class AjaxError extends Error {
	constructor( message: string, public readonly code: string ) {
		super( message );
	}
}

let cached: AjaxConfig | null | undefined;

export function ajaxConfig(): AjaxConfig | null {
	if ( cached !== undefined ) {
		return cached;
	}
	const node = document.getElementById( 'wpe-ui-ajax' );
	try {
		cached = node ? ( JSON.parse( node.textContent ?? '' ) as AjaxConfig ) : null;
	} catch {
		cached = null;
	}
	return cached;
}

export async function ajax< T = unknown >( type: string, payload: Record< string, unknown >, config = ajaxConfig() ): Promise< T > {
	const nonce = config?.nonces[ type ];
	if ( ! config || ! nonce ) {
		throw new AjaxError( 'This action is not available.', 'unknown_request_type' );
	}
	return gatewayRequest<T>( config.url, config.action, type, nonce, payload );
}

export async function gatewayRequest<T>( url: string, action: string, type: string, nonce: string, payload: Record<string, unknown>, fallback = 'The request failed.' ): Promise<T> {
	if ( !url || !action || !nonce || !type || new URL( url, location.href ).origin !== location.origin ) {
		throw new AjaxError( 'This action is not available.', 'unknown_request_type' );
	}
	const body = new URLSearchParams( { action, type, nonce, payload_json: JSON.stringify( payload ) } );
	let response: Response;
	try {
		response = await fetch( url, { method: 'POST', credentials: 'same-origin', body } );
	} catch {
		throw new AjaxError( 'The site could not be reached. Check your connection and try again.', 'network' );
	}
	const envelope: unknown = await response.json().catch( () => null );
	if ( !envelope || typeof envelope !== 'object' || !( 'success' in envelope ) || typeof envelope.success !== 'boolean' ) {
		throw new AjaxError( 'The server returned an unexpected response.', 'invalid_response' );
	}
	const data = 'data' in envelope ? envelope.data : undefined;
	if ( !response.ok || !envelope.success ) {
		const error = 'error' in envelope ? envelope.error : undefined;
		const detail = data && typeof data === 'object' && 'error' in data ? data.error : undefined;
		const info = error && typeof error === 'object' ? error : {};
		const message = 'message' in info && typeof info.message === 'string' ? info.message : detail;
		const code = 'code' in info && typeof info.code === 'string' ? info.code : 'error';
		throw new AjaxError( typeof message === 'string' ? message : fallback, code );
	}
	return data as T;
}
