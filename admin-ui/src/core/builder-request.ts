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
	const body = new URLSearchParams( {
		action: connection.ajaxAction, type: route.type, nonce: route.nonce,
		payload_json: JSON.stringify( payload ),
	} );
	const response = await fetch( connection.ajaxUrl, {
		method: 'POST', credentials: 'same-origin',
		headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
		body: body.toString(),
	} );
	const envelope: unknown = await response.json();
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
