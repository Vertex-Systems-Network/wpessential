( function () {
	'use strict';
	// Only observe errors raised while the marked inline script is running.
	// No message, source, URL, stack or visitor information leaves this tab.
	window.addEventListener( 'error', function ( event ) {
		const script = document.currentScript;
		if ( !( event instanceof ErrorEvent ) || !script || script.src ) return;
		const key = script.getAttribute( 'data-wpe-diagnostic' );
		if ( !key || !/^\d+:\d+:[a-z0-9]{1,32}:\d+$/.test( key ) ) return;
		try {
			sessionStorage.setItem( 'wpe-js-error:' + key, String( Date.now() ) );
		} catch {
			// Browsers may disable tab storage.
		}
	} );
} )();
