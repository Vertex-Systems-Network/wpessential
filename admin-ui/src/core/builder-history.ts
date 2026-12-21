import { builderRead, builderRequest } from './builder-request';
type Route = { type: string; nonce: string };
type Bootstrap = { ajaxUrl?: string; ajaxAction?: string; routes?: { revisionInfo?: Route; restoreRevision?: Route } };
type Summary = { revision: number; status: string; author: string; saved_at: string };
export type Preview = { revision: number; status: string; payload: Record<string, unknown>; dependencies: string[] };
type Reply = { error?: string; items?: Summary[]; next_before?: number | null; can_restore?: boolean; selected?: Preview; current?: Preview; definition?: { revision?: number } };

export function bindBuilderHistory( form: HTMLFormElement, prefix: 'cpt' | 'taxonomy', sidebar: HTMLElement, bootstrapId: string ): void {
	let bootstrap: Bootstrap;
	try {
		bootstrap = JSON.parse( document.getElementById( bootstrapId )?.textContent ?? '{}' ) as Bootstrap;
	} catch { return; }
	const info = bootstrap.routes?.revisionInfo;
	const restoreRoute = bootstrap.routes?.restoreRevision;
	const url = bootstrap.ajaxUrl;
	const action = bootstrap.ajaxAction;
	if ( ! info || ! restoreRoute || ! url || ! action ) return;
	const request = async ( route: Route, payload: Record<string, unknown> ): Promise<Reply> => {
		const send = route === info ? builderRead : builderRequest;
		const data = await send( { ajaxUrl: url, ajaxAction: action }, route, payload, 'Revision request failed.' ) as Reply | undefined;
		if ( !data || data.error ) throw new Error( data?.error ?? 'Revision request failed.' );
		return data;
	};
	bindHistory( form, prefix, sidebar, {
		help: 'Only recorded snapshots are available. Earlier overwritten revisions and unknown authors cannot be recovered. Restore changes settings only, not lifecycle, lock or dependencies.',
		list: ( identity, cursor ) => request( info, { ...identity, history: true, ...( cursor === null ? {} : { before: cursor } ) } ),
		preview: ( identity, revision ) => request( info, { ...identity, revision } ),
		confirm: revision => window.confirm( 'Restore revision ' + revision + ' as a new revision? Unsaved editor changes will be discarded.' ),
		restore: async ( identity, revision ) => {
			const result = await request( restoreRoute, { ...identity, revision, confirmed: true } );
			return result.definition?.revision;
		},
		restored: () => window.location.reload(),
	} );
}

type Identity = { id: string; expected_revision: number };
export interface RevisionAdapter {
	help: string;
	restoreLabel?: string;
	list: ( identity: Identity, before: number | null ) => Promise<Reply>;
	preview: ( identity: Identity, revision: number ) => Promise<Reply>;
	confirm: ( revision: number ) => boolean | Promise<boolean>;
	restore: ( identity: Identity, revision: number ) => Promise<number | undefined>;
	restored: () => void;
}

export function bindHistory( form: HTMLElement, prefix: string, sidebar: HTMLElement, adapter: RevisionAdapter ): void {
	const idInput = form.querySelector<HTMLInputElement>( '#wpessential-' + prefix + '-id' );
	const revisionInput = form.querySelector<HTMLInputElement>( '#wpessential-' + prefix + '-revision' );
	const makeButton = ( title: string ): HTMLButtonElement => {
		const button = document.createElement( 'button' );
		button.type = 'button';
		button.className = 'wpe-ui-button wpe-ui-button--secondary';
		button.textContent = title;
		return button;
	};
	const trigger = makeButton( 'Revision history' );
	const refresh = (): void => {
		const revision = Number( revisionInput?.value );
		trigger.disabled = !idInput?.value || !Number.isSafeInteger( revision ) || revision < 1;
	};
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
		const { dialog, heading, help, status, list } = historyDialog();
		help.textContent = adapter.help;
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
				const data = await adapter.preview( identity, item.revision );
				if ( !dialog.open ) return;
				if ( !data.selected || !data.current || data.selected.revision !== item.revision || data.current.revision !== expected_revision ) throw new Error( 'Revision preview unavailable.' );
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
					const restore = makeButton( adapter.restoreLabel ?? 'Restore these settings' );
					restore.addEventListener( 'click', async () => {
						if ( busy ) return;
						busy = true;
						restore.disabled = true;
						close.disabled = true;
						try {
							if ( !await adapter.confirm( item.revision ) || !dialog.open ) return;
							status.textContent = 'Restoring revision…';
							const saved = await adapter.restore( identity, item.revision );
							if ( saved !== expected_revision + 1 ) throw new Error( 'Restore outcome uncertain. Reload before retrying.' );
							dialog.close();
							adapter.restored();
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
				const data = await adapter.list( identity, cursor );
				if ( !dialog.open ) return;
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
				const next = data.next_before;
				cursor = typeof next === 'number' && Number.isSafeInteger( next ) && next > 0 && next < ( cursor ?? Infinity ) ? next : null;
				more.hidden = cursor === null;
				status.textContent = list.childElementCount ? '' : 'No recorded revisions.';
			} catch ( error ) {
				more.hidden = false;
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

function historyDialog() {
	const dialog = document.createElement( 'dialog' );
	dialog.className = 'wpe-ui-dialog wpe-ui-builder-export wpe-ui-builder-history';
	const heading = document.createElement( 'h2' );
	heading.id = 'wpe-builder-history-title';
	heading.textContent = 'Revision history';
	dialog.setAttribute( 'aria-labelledby', heading.id );
	const help = document.createElement( 'p' );
	const status = document.createElement( 'div' );
	status.setAttribute( 'role', 'status' );
	const list = document.createElement( 'ul' );
	return { dialog, heading, help, status, list };
}
