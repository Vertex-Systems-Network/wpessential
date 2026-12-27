/** WordPress admin preferences stay local to this browser, site, user and table. */
export function listingStorageKey( id: string, uid: unknown, pathname: string ): string {
	const legacy = 'wpe-list-settings:' + id;
	if ( typeof uid !== 'number' && typeof uid !== 'string' ) return legacy;
	if ( !/^[1-9][0-9]*$/.test( String( uid ) ) ) return legacy;
	const directory = pathname.slice( 0, pathname.lastIndexOf( '/' ) + 1 );
	return 'wpe-list-settings-v2:' + encodeURIComponent( directory ) + ':' + uid + ':' + id;
}

export function readListingSettings( storage: Storage, key: string, id: string ): string | null {
	const current = storage.getItem( key );
	const legacy = 'wpe-list-settings:' + id;
	if ( current !== null || key === legacy ) return current;
	const previous = storage.getItem( legacy );
	if ( previous !== null ) {
		// Never delete the original if the scoped write fails.
		try {
			storage.setItem( key, previous );
			storage.removeItem( legacy );
		} catch {
			return previous;
		}
	}
	return previous;
}
