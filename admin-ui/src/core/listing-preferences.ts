type Preferences = { url: string; nonce: string; values: Record<string, unknown> };
let queue = Promise.resolve();

/** Keep writes ordered across tables on the page. Local storage remains available offline. */
export function listingPreferences( table: HTMLTableElement, settingsKey: string ) {
	const config = ( window as Window & { wpeListingPreferences?: Preferences } ).wpeListingPreferences;
	const id = table.id;
	if ( !id || !config?.nonce || new URL( config.url, location.href ).origin !== location.origin ) {
		return { saved: undefined, save: ( _value: string ) => undefined };
	}
	let saved = Object.prototype.hasOwnProperty.call( config.values, id ) ? JSON.stringify( config.values[ id ] ) : undefined;
	const pendingKey = settingsKey + ':pending';
	const confirmedKey = settingsKey + ':confirmed';
	let latest = 0;
	const save = ( settings: string ): void => {
		const version = ++latest;
		const pending = JSON.stringify( { time: Date.now(), settings } );
		try { sessionStorage.setItem( pendingKey, pending ); } catch {}
		if ( settings === 'null' ) delete config.values[ id ];
		else config.values[ id ] = JSON.parse( settings );
		queue = queue.then( async () => {
			if ( version !== latest ) return;
			const body = new URLSearchParams( { action: 'wpessential_listing_settings', _wpnonce: config.nonce, table: id, settings } );
			const response = await fetch( config.url, { method: 'POST', credentials: 'same-origin', body, keepalive: true } );
			if ( !response.ok || ( await response.json() )?.success !== true ) throw new Error( 'Preference sync failed.' );
			try {
				if ( sessionStorage.getItem( pendingKey ) === pending ) {
					// A reload may already have requested its server snapshot.
					sessionStorage.setItem( confirmedKey, JSON.stringify( { time: Date.now(), settings } ) );
					sessionStorage.removeItem( pendingKey );
				}
			} catch {}
		} ).catch( () => {
			if ( version === latest ) table.dispatchEvent( new CustomEvent( 'wpessential:preferences-error', { bubbles: true } ) );
		} );
	};
	// An immediate navigation can race the queued request. Replay only a recent unconfirmed write in this tab.
	try {
		const pending = JSON.parse( sessionStorage.getItem( pendingKey ) ?? 'null' );
		if ( typeof pending?.settings === 'string' && Date.now() - pending.time < 60000 ) {
			const value = JSON.parse( pending.settings );
			if ( value === null || ( value && typeof value === 'object' && !Array.isArray( value ) ) ) {
				saved = value === null ? '{}' : pending.settings;
				save( pending.settings );
			}
		} else {
			sessionStorage.removeItem( pendingKey );
			const confirmed = JSON.parse( sessionStorage.getItem( confirmedKey ) ?? 'null' );
			// Use this tab's acknowledgment only when the current navigation
			// overlapped the write. Later navigations trust the server again.
			if ( typeof confirmed?.settings === 'string' && confirmed.time >= performance.timeOrigin && confirmed.time <= Date.now() ) {
				const value = JSON.parse( confirmed.settings );
				if ( value === null || ( typeof value === 'object' && !Array.isArray( value ) ) ) {
					saved = value === null ? '{}' : confirmed.settings;
				}
			}
			sessionStorage.removeItem( confirmedKey );
		}
	} catch {}
	return { saved, save };
}
