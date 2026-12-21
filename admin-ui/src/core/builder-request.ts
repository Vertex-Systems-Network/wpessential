import { gatewayRequest } from './ajax';
type Connection = { ajaxUrl: string; ajaxAction: string };
type Route = { type: string; nonce: string };

/** Module adapters validate the shape of the returned payload. */
export async function builderRequest(
	connection: Connection, route: Route, payload: Record<string, unknown>,
	fallback = 'The requested change could not be completed.'
): Promise<unknown> {
	return gatewayRequest( connection.ajaxUrl, connection.ajaxAction, route.type, route.nonce, payload, fallback );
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
