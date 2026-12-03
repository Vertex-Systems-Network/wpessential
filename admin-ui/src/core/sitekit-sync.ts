import type { ControlsConfig } from './controls';

let started = false;
let currentRevision = '';
let syncConfig: NonNullable< ControlsConfig['sync'] > | null = null;

async function readRevision(): Promise< string > {
	if ( ! syncConfig ) return '';
	const { url, action, nonce } = syncConfig;
	const response = await fetch( url, {
		method: 'POST',
		credentials: 'same-origin',
		body: new URLSearchParams( { action, nonce } ),
	} );
	if ( ! response.ok ) return '';
	const result = await response.json() as { success?: boolean; data?: { revision?: string } };
	return result.success ? result.data?.revision ?? '' : '';
}

export function savedKitRevision( revision: string | undefined ): void {
	if ( revision ) {
		currentRevision = revision;
		document.querySelector( '.wpe-sitekit-sync-notice' )?.remove();
	}
}

/** A publish on this screen is our own edit, so adopt the new canonical revision. */
export async function refreshSavedKitRevision(): Promise< void > {
	try {
		savedKitRevision( await readRevision() );
	} catch {
		// The next successful check can still detect an external change.
	}
}

export function startKitSync( config: ControlsConfig ): void {
	if ( started || ! config.sync?.revision || ! config.sync.url ) return;
	started = true;
	syncConfig = config.sync;
	currentRevision = config.sync.revision;
	let checking = false;
	const check = async (): Promise< void > => {
		if ( checking || document.hidden ) return;
		checking = true;
		try {
			const revision = await readRevision();
			if ( ! revision || revision === currentRevision ) return;
			if ( document.querySelector( '.wpe-sitekit-sync-notice' ) ) return;
			const notice = document.createElement( 'div' );
			notice.className = 'wpe-sitekit-sync-notice';
			notice.setAttribute( 'role', 'alert' );
			const message = document.createElement( 'span' );
			message.textContent = 'Shared design settings changed in another open screen. Refresh before saving here; otherwise your edits may replace newer values.';
			const button = document.createElement( 'button' );
			button.type = 'button';
			button.textContent = 'Refresh now';
			button.addEventListener( 'click', () => window.location.reload() );
			notice.append( message, button );
			document.body.append( notice );
		} catch {
			// A temporary network error must not interrupt editing.
		} finally {
			checking = false;
		}
	};
	window.setInterval( check, 15000 );
	window.addEventListener( 'focus', check );
	document.addEventListener( 'visibilitychange', check );
}
