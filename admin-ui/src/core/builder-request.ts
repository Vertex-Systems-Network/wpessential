type Connection = { ajaxUrl: string; ajaxAction: string };
type Route = { type: string; nonce: string };

function object( value: unknown ): value is Record<string, unknown> {
	return !!value && typeof value === 'object' && !Array.isArray( value );
}

/** Module adapters validate the shape of the returned payload. */
export async function builderRequest(
	connection: Connection, route: Route, payload: Record<string, unknown>,
	fallback = 'The requested change could not be completed.'
): Promise<unknown> {
	if ( new URL( connection.ajaxUrl, location.href ).origin !== location.origin || !route.nonce || !route.type ) {
		throw new Error( 'This action is not available.' );
	}
	const body = new URLSearchParams( {
		action: connection.ajaxAction, type: route.type, nonce: route.nonce,
		payload_json: JSON.stringify( payload ),
	} );
	let response: Response;
	try {
		response = await fetch( connection.ajaxUrl, {
			method: 'POST', credentials: 'same-origin',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
			body: body.toString(),
		} );
	} catch {
		throw new Error( 'The site could not be reached. Check your connection and try again.' );
	}
	const envelope: unknown = await response.json().catch( () => null );
	if ( !object( envelope ) || typeof envelope.success !== 'boolean' ) {
		throw new Error( 'WPEssential returned an invalid AJAX response.' );
	}
	if ( !response.ok || !envelope.success ) {
		const error = object( envelope.error ) ? envelope.error.message : undefined;
		const detail = object( envelope.data ) ? envelope.data.error : undefined;
		throw new Error( typeof error === 'string' ? error : typeof detail === 'string' ? detail : fallback );
	}
	return envelope.data;
}

const pending = new Map<string, Promise<unknown>>();

/** Share only concurrent reads. Never cache a settled result or coalesce writes. */
export function builderRead( connection: Connection, route: Route, payload: Record<string, unknown>, fallback?: string ): Promise<unknown> {
	const key = JSON.stringify( [ connection.ajaxUrl, connection.ajaxAction, route.type, route.nonce, payload, fallback ] );
	const active = pending.get( key );
	if ( active ) return active;
	const request = builderRequest( connection, route, payload, fallback ).finally( () => { pending.delete( key ); } );
	pending.set( key, request );
	return request;
}
