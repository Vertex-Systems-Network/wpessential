type Route = { type: string; nonce: string };
type Bootstrap = { ajaxUrl?: string; ajaxAction?: string; routes?: { revisionInfo?: Route; restoreRevision?: Route } };
type Summary = { revision: number; status: string; author: string; saved_at: string };
type Preview = { revision: number; status: string; payload: Record<string, unknown>; dependencies: string[] };
type Reply = { error?: string; items?: Summary[]; next_before?: number | null; can_restore?: boolean; selected?: Preview; current?: Preview; definition?: { revision?: number } };

export function bindBuilderHistory( form: HTMLFormElement, prefix: 'cpt' | 'taxonomy', sidebar: HTMLElement ): void {
	let bootstrap: Bootstrap;
	try {
		bootstrap = JSON.parse( document.getElementById( prefix === 'cpt' ? 'wpessential-admin-bootstrap' : 'wpessential-taxonomy-bootstrap' )?.textContent ?? '{}' ) as Bootstrap;
	} catch { return; }
	const info = bootstrap.routes?.revisionInfo;
	const restoreRoute = bootstrap.routes?.restoreRevision;
	const url = bootstrap.ajaxUrl;
	const action = bootstrap.ajaxAction;
	if ( ! info || ! restoreRoute || ! url || ! action ) return;
	const idInput = form.querySelector<HTMLInputElement>( '#wpessential-' + prefix + '-id' );
	const revisionInput = form.querySelector<HTMLInputElement>( '#wpessential-' + prefix + '-revision' );
	const makeButton = ( title: string ): HTMLButtonElement => {
		const button = document.createElement( 'button' );
		button.type = 'button';
		button.className = 'wpe-ui-button wpe-ui-button--secondary';
		button.textContent = title;
		return button;
	};
	const request = async ( route: Route, payload: Record<string, unknown> ): Promise<Reply> => {
		const body = new URLSearchParams( { action, type: route.type, nonce: route.nonce, payload_json: JSON.stringify( payload ) } );
		const response = await fetch( url, { method: 'POST', credentials: 'same-origin', body } );
		const envelope = await response.json() as { success?: boolean; data?: Reply };
		if ( ! response.ok || ! envelope.success || ! envelope.data || envelope.data.error ) throw new Error( envelope.data?.error ?? 'Revision request failed.' );
		return envelope.data;
	};
	const trigger = makeButton( 'Revision history' );
	const refresh = (): void => { trigger.disabled = ! idInput?.value || Number( revisionInput?.value ) < 1; };
	const observer = new MutationObserver( refresh );
	for ( const input of [ idInput, revisionInput ] ) {
		if ( input ) observer.observe( input, { attributes: true, attributeFilter: [ 'value' ] } );
	}
	form.addEventListener( 'change', refresh );
	form.addEventListener( 'reset', () => window.setTimeout( refresh ) );
	sidebar.append( trigger );
	refresh();

	trigger.addEventListener( 'click', () => {
		const id = idInput?.value;
		const expected_revision = Number( revisionInput?.value );
		if ( ! id || ! Number.isInteger( expected_revision ) || expected_revision < 1 ) return;
		const identity = { id, expected_revision };
		const dialog = document.createElement( 'dialog' );
		dialog.className = 'wpe-ui-dialog wpe-ui-builder-export wpe-ui-builder-history';
		const heading = document.createElement( 'h2' );
		heading.id = 'wpe-builder-history-title';
		heading.textContent = 'Revision history';
		dialog.setAttribute( 'aria-labelledby', heading.id );
		const help = document.createElement( 'p' );
		help.textContent = 'Only recorded snapshots are available. Earlier overwritten revisions and unknown authors cannot be recovered. Restore changes settings only, not lifecycle, lock or dependencies.';
		const status = document.createElement( 'p' );
		status.setAttribute( 'role', 'status' );
		const list = document.createElement( 'ul' );
		const details = document.createElement( 'div' );
		const more = makeButton( 'Load older revisions' );
		more.hidden = true;
		const close = makeButton( 'Close' );
		close.addEventListener( 'click', () => dialog.close() );
		let cursor: number | null = null;
		let canRestore = false;
		let busy = false;
		const renderPreview = async ( item: Summary, button: HTMLButtonElement ): Promise<void> => {
			if ( busy ) return;
			busy = true;
			button.disabled = true;
			details.replaceChildren();
			status.textContent = 'Loading revision…';
			try {
				const data = await request( info, { ...identity, revision: item.revision } );
				if ( ! data.selected || ! data.current ) throw new Error( 'Revision preview unavailable.' );
				const selected = data.selected;
				const current = data.current;
				const columns = document.createElement( 'div' );
				columns.className = 'wpe-ui-builder-history__compare';
				for ( const entry of [ selected, current ] ) {
					const section = document.createElement( 'section' );
					const title = document.createElement( 'h3' );
					title.textContent = ( entry === selected ? 'Selected revision ' : 'Current revision ' ) + entry.revision;
					const pre = document.createElement( 'pre' );
					pre.tabIndex = 0;
					pre.textContent = JSON.stringify( entry, null, 2 );
					section.append( title, pre );
					columns.append( section );
				}
				details.append( columns );
				const changed = Array.from( new Set( [ ...Object.keys( selected.payload ), ...Object.keys( current.payload ) ] ) ).filter( ( key ) => JSON.stringify( selected.payload[key] ) !== JSON.stringify( current.payload[key] ) );
				const changes = document.createElement( 'p' );
				changes.textContent = changed.length ? 'Changed settings: ' + changed.join( ', ' ) : 'No settings differences.';
				details.prepend( changes );
				const diff = document.createElement( 'div' );
				diff.className = 'wpe-ui-builder-history__diff';
				for ( const key of changed ) {
					const row = document.createElement( 'section' );
					row.className = 'wpe-ui-builder-history__diff-row';
					const before = Object.hasOwn( selected.payload, key );
					const after = Object.hasOwn( current.payload, key );
					const label = document.createElement( 'h4' );
					label.textContent = key + ' — ' + ( ! before ? 'Added' : ! after ? 'Removed' : 'Changed' );
					const values = document.createElement( 'div' );
					values.className = 'wpe-ui-builder-history__diff-values';
					for ( const [ present, value, side ] of [ [ before, selected.payload[key], 'old' ], [ after, current.payload[key], 'new' ] ] as const ) {
						const box = document.createElement( 'div' );
						box.className = 'wpe-ui-builder-history__' + side;
						const caption = document.createElement( 'strong' );
						caption.textContent = side === 'old' ? 'Selected revision' : 'Current revision';
						const pre = document.createElement( 'pre' );
						pre.textContent = present ? ( JSON.stringify( value, null, 2 ) ?? 'Not set' ) : 'Not set';
						box.append( caption, pre );
						values.append( box );
					}
					row.append( label, values );
					diff.append( row );
				}
				changes.after( diff );
				if ( canRestore && item.revision < expected_revision ) {
					const restore = makeButton( 'Restore these settings' );
					restore.addEventListener( 'click', async () => {
						if ( busy || ! window.confirm( 'Restore revision ' + item.revision + ' as a new revision? Unsaved editor changes will be discarded.' ) ) return;
						busy = true;
						restore.disabled = true;
						close.disabled = true;
						status.textContent = 'Restoring revision…';
						try {
							const result = await request( restoreRoute, { ...identity, revision: item.revision, confirmed: true } );
							if ( result.definition?.revision !== expected_revision + 1 ) throw new Error( 'Restore outcome uncertain; reload before retrying.' );
							window.location.reload();
						} catch ( error ) {
							status.textContent = error instanceof Error ? error.message : 'Restore failed.';
						} finally {
							busy = false;
							restore.disabled = false;
							close.disabled = false;
						}
					} );
					details.append( restore );
				}
				status.textContent = '';
			} catch ( error ) {
				status.textContent = error instanceof Error ? error.message : 'Preview failed.';
			} finally {
				busy = false;
				button.disabled = false;
			}
		};
		const load = async (): Promise<void> => {
			if ( busy ) return;
			busy = true;
			more.disabled = true;
			status.textContent = 'Loading revisions…';
			try {
				const data = await request( info, { ...identity, history: true, ...( cursor === null ? {} : { before: cursor } ) } );
				canRestore = data.can_restore === true;
				for ( const item of data.items ?? [] ) {
					const row = document.createElement( 'li' );
					const label = document.createElement( 'span' );
					label.textContent = 'Revision ' + item.revision + ' · ' + item.status + ' · ' + item.author + ' · ' + item.saved_at;
					const preview = makeButton( 'View revision ' + item.revision );
					preview.addEventListener( 'click', () => { void renderPreview( item, preview ); } );
					row.append( label, preview );
					list.append( row );
				}
				cursor = data.next_before ?? null;
				more.hidden = cursor === null;
				status.textContent = list.childElementCount ? '' : 'No recorded revisions.';
			} catch ( error ) {
				status.textContent = error instanceof Error ? error.message : 'History unavailable.';
			} finally {
				busy = false;
				more.disabled = false;
			}
		};
		more.addEventListener( 'click', () => { void load(); } );
		dialog.addEventListener( 'cancel', ( event ) => { if ( close.disabled ) event.preventDefault(); } );
		dialog.addEventListener( 'close', () => { dialog.remove(); trigger.focus(); }, { once: true } );
		dialog.append( heading, help, status, list, more, details, close );
		( form.closest( '.wpe-ui' ) ?? document.body ).append( dialog );
		dialog.showModal();
		void load();
	} );
}
