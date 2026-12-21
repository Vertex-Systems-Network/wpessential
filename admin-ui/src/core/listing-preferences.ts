type Preferences = { url: string; nonce: string; values: Record<string, unknown> };
let queue = Promise.resolve();

/** Keep writes ordered across tables on the page. Local storage remains available offline. */
export function listingPreferences( table: HTMLTableElement ) {
	const config = ( window as Window & { wpeListingPreferences?: Preferences } ).wpeListingPreferences;
	const id = table.id;
	if ( !id || !config?.nonce || new URL( config.url, location.href ).origin !== location.origin ) {
		return { saved: undefined, save: ( _value: string ) => undefined };
	}
	const saved = Object.prototype.hasOwnProperty.call( config.values, id ) ? JSON.stringify( config.values[ id ] ) : undefined;
	let latest = 0;
	const save = ( settings: string ): void => {
		const version = ++latest;
		if ( settings === 'null' ) delete config.values[ id ];
		else config.values[ id ] = JSON.parse( settings );
		queue = queue.then( async () => {
			if ( version !== latest ) return;
			const body = new URLSearchParams( { action: 'wpessential_listing_settings', _wpnonce: config.nonce, table: id, settings } );
			const response = await fetch( config.url, { method: 'POST', credentials: 'same-origin', body, keepalive: true } );
			if ( !response.ok || ( await response.json() )?.success !== true ) throw new Error( 'Preference sync failed.' );
		} ).catch( () => {
			if ( version === latest ) table.dispatchEvent( new CustomEvent( 'wpessential:preferences-error', { bubbles: true } ) );
		} );
	};
	return { saved, save };
}
