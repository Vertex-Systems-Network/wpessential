( function () {
	'use strict';
	// Keep only the time of the failure in the current administrator's tab.
	function record( key ) {
		if ( !key || !/^\d+:\d+:[a-z0-9]{1,32}:\d+$/.test( key ) ) return;
		if ( !document.querySelector( 'script[data-wpe-diagnostic="' + key + '"]' ) ) return;
		try {
			sessionStorage.setItem( 'wpe-js-error:' + key, String( Date.now() ) );
		} catch {
			// Browsers may disable tab storage.
		}
	}

	function identify( filename, error ) {
		try {
			const trace = error instanceof Error && typeof error.stack === 'string' ? error.stack : '';
			const match = /(?:^|[\s(@/])wpe-snippet-(\d+)-(\d+)-([a-z0-9]{1,32})-(\d+)\.js(?=[:)\s]|$)/.exec( filename + '\n' + trace.slice( trace.indexOf( '\n' ) + 1, 8192 ) );
			if ( match ) record( match.slice( 1 ).join( ':' ) );
		} catch {
			// A rejected value may have inaccessible properties.
		}
	}

	window.addEventListener( 'error', function ( event ) {
		if ( !( event instanceof ErrorEvent ) ) return;
		const script = document.currentScript;
		const key = script && !script.src && script.getAttribute( 'data-wpe-diagnostic' );
		if ( key ) record( key );
		else identify( event.filename, event.error );
	} );
	window.addEventListener( 'unhandledrejection', function ( event ) {
		identify( '', event.reason );
	} );
} )();
