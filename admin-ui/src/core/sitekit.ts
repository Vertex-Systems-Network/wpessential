// Site Kit screen: binds each field wrapper (.wpec[data-wpec]) to a control from ./controls,
// switches groups as tabs without reloading, and saves a group in place over AJAX.
import { ajax, ajaxConfig, AjaxError } from './ajax';
import { configure, create, h, observeDevice, setDevice, updateBreakpoints, type ControlOptions, type ControlsConfig } from './controls';
import { toast } from './toast';
import { refreshSavedKitRevision, savedKitRevision, startKitSync } from './sitekit-sync';

type LegacyImportStatus = {
	import_ready: boolean;
	source_count: number;
	supported_rows: number;
	inert_php_or_unknown: number;
	source_digest: string;
	checkpoint_phase: string;
	checkpoint_offset: number;
	checkpoint_matches: boolean;
	can_resume: boolean;
	can_verify: boolean;
};

type LegacyImportResult = {
	phase: string;
	source_digest?: string;
	source_count?: number;
	next_offset?: number;
	verified?: boolean;
	stale_cursor?: boolean;
	import_ready?: boolean;
};

/** Preview is read-only. Every copy, restart and verify requires an explicit button press. */
function bindLegacyImportPanel( root: HTMLElement | null ): void {
	if ( ! root ) {
		return;
	}
	const route = root.dataset.wpeLegacyImportRoute ?? '';
	const preview = root.querySelector< HTMLButtonElement >( '[data-wpe-legacy-import-preview]' );
	const start = root.querySelector< HTMLButtonElement >( '[data-wpe-legacy-import-start]' );
	const resume = root.querySelector< HTMLButtonElement >( '[data-wpe-legacy-import-resume]' );
	const restart = root.querySelector< HTMLButtonElement >( '[data-wpe-legacy-import-restart]' );
	const verify = root.querySelector< HTMLButtonElement >( '[data-wpe-legacy-import-verify]' );
	const pause = root.querySelector< HTMLButtonElement >( '[data-wpe-legacy-import-pause]' );
	const statusText = root.querySelector< HTMLElement >( '[data-wpe-legacy-import-status]' );
	const summary = root.querySelector< HTMLElement >( '[data-wpe-legacy-import-summary]' );
	const progress = root.querySelector< HTMLProgressElement >( '[data-wpe-legacy-import-progress]' );
	const progressLabel = root.querySelector< HTMLElement >( '[data-wpe-legacy-import-progress-label]' );
	const sourceCount = root.querySelector< HTMLElement >( '[data-wpe-legacy-import-count]' );
	const supportedCount = root.querySelector< HTMLElement >( '[data-wpe-legacy-import-supported]' );
	const inertCount = root.querySelector< HTMLElement >( '[data-wpe-legacy-import-inert]' );
	if ( ! route || ! preview || ! start || ! resume || ! restart || ! verify || ! pause || ! statusText || ! summary || ! progress || ! progressLabel || ! sourceCount || ! supportedCount || ! inertCount ) {
		return;
	}

	let current: LegacyImportStatus | null = null;
	let pauseRequested = false;
	const count = ( value: number | undefined ): number => typeof value === 'number' && Number.isSafeInteger( value ) && value >= 0 ? value : 0;
	const setBusy = ( busy: boolean ): void => {
		preview.disabled = busy;
		start.disabled = busy;
		resume.disabled = busy;
		restart.disabled = busy;
		verify.disabled = busy;
		pause.hidden = ! busy;
		pause.disabled = ! busy;
		if ( ! busy ) pause.textContent = 'Pause after current batch';
	};
	const updateProgress = ( completed: number, total: number ): void => {
		progress.max = Math.max( 1, total );
		progress.value = Math.min( completed, total );
		progressLabel.textContent = String( Math.min( completed, total ) ) + ' / ' + String( total );
	};
	const showStatus = ( data: LegacyImportStatus ): void => {
		current = data;
		summary.hidden = false;
		sourceCount.textContent = String( count( data.source_count ) );
		supportedCount.textContent = String( count( data.supported_rows ) );
		inertCount.textContent = String( count( data.inert_php_or_unknown ) );
		const offset = count( data.checkpoint_offset );
		const total = count( data.source_count );
		updateProgress( offset, total );
		start.hidden = true;
		resume.hidden = true;
		restart.hidden = true;
		verify.hidden = true;
		if ( ! data.import_ready ) {
			statusText.textContent = 'This legacy source is malformed or cannot be safely imported. No rows were copied.';
		} else if ( total === 0 ) {
			statusText.textContent = 'No legacy snippets were found.';
		} else if ( data.can_resume ) {
			resume.hidden = false;
			statusText.textContent = 'An import is in progress. Resume continues from the saved checkpoint.';
		} else if ( data.can_verify ) {
			verify.hidden = false;
			statusText.textContent = 'All source rows were copied. Verify the mapped rows before considering the migration complete.';
		} else if ( data.checkpoint_matches && data.checkpoint_phase === 'verified' ) {
			statusText.textContent = 'This source snapshot has already been copied and verified.';
		} else if ( data.checkpoint_phase && ! data.checkpoint_matches ) {
			restart.hidden = false;
			statusText.textContent = 'The legacy source changed after the saved checkpoint. Restarting creates a new snapshot; already copied rows remain preserved.';
		} else {
			start.hidden = false;
			statusText.textContent = 'Preview complete. No data has been copied yet.';
		}
	};
	const refreshStatus = async (): Promise<LegacyImportStatus> => {
		const result = await ajax< LegacyImportStatus >( route, { operation: 'status' } );
		showStatus( result );
		return result;
	};
	const setError = ( error: unknown ): void => {
		statusText.textContent = error instanceof AjaxError ? error.message : 'The import request failed. Preview again to check the saved checkpoint.';
	};
	const runBatches = async ( offset: number, restartSnapshot: boolean ): Promise<void> => {
		if ( ! current ) return;
		const snapshot = current;
		pauseRequested = false;
		setBusy( true );
		let cursor = offset;
		let restartSource = restartSnapshot;
		try {
			while ( ! pauseRequested ) {
				const result = await ajax< LegacyImportResult >( route, {
					operation: 'batch',
					source_digest: snapshot.source_digest,
					offset: cursor,
					batch_size: 10,
					restart: restartSource,
				} );
				restartSource = false;
				cursor = count( result.next_offset );
				updateProgress( cursor, count( result.source_count ?? snapshot.source_count ) );
				if ( result.phase === 'ready_to_verify' ) {
					statusText.textContent = 'Rows copied. Run verification to confirm the complete source snapshot.';
					pauseRequested = false;
					await refreshStatus();
					break;
				}
				if ( result.phase === 'source_changed' || result.phase === 'blocked' || result.stale_cursor ) {
					await refreshStatus();
					break;
				}
			}
			if ( pauseRequested ) {
				statusText.textContent = 'Paused after the current batch. The saved checkpoint is ready to resume.';
				await refreshStatus();
			}
		} catch ( error ) {
			setError( error );
		} finally {
			setBusy( false );
		}
	};

	preview.addEventListener( 'click', async () => {
		setBusy( true );
		statusText.textContent = 'Checking the legacy source and saved checkpoint…';
		try {
			await refreshStatus();
		} catch ( error ) {
			setError( error );
		} finally {
			setBusy( false );
		}
	} );
	start.addEventListener( 'click', () => void runBatches( 0, false ) );
	resume.addEventListener( 'click', () => void runBatches( count( current?.checkpoint_offset ), false ) );
	restart.addEventListener( 'click', () => void runBatches( 0, true ) );
	verify.addEventListener( 'click', async () => {
		if ( ! current ) return;
		setBusy( true );
		try {
			const result = await ajax< LegacyImportResult >( route, { operation: 'verify', source_digest: current.source_digest } );
			if ( result.verified ) statusText.textContent = 'The copied rows match the complete legacy source snapshot.';
			await refreshStatus();
		} catch ( error ) {
			setError( error );
		} finally {
			setBusy( false );
		}
	} );
	pause.addEventListener( 'click', () => {
		pauseRequested = true;
		pause.textContent = 'Pausing after current batch…';
		pause.disabled = true;
	} );
}

function bindField( root: HTMLElement ): void {
	const input = root.querySelector< HTMLInputElement >( '.wpec__value' );
	const head = root.querySelector< HTMLElement >( '.wpec__head' );
	const reset = root.querySelector< HTMLButtonElement >( '.wpec__reset' );
	if ( ! input || ! head || root.dataset.ready ) {
		return;
	}
	root.dataset.ready = '1';
	const opt = JSON.parse( root.dataset.wpec ?? '{}' ) as ControlOptions;
	const label = root.querySelector( '.wpec__label' )?.textContent ?? '';
	const sync = (): void => {
		control.refresh();
		control.refreshDevices?.();
		if ( reset ) {
			reset.hidden = input.value === '';
		}
		root.classList.toggle( 'is-set', input.value !== '' );
	};
	const control = create( opt.type ?? 'text', {
		opt,
		label,
		get: () => input.value,
		set: ( value ) => {
			input.value = value;
			input.dispatchEvent( new Event( 'change', { bubbles: true } ) );
		},
	} );
	if ( control.devices ) {
		head.insertBefore( control.devices, reset );
	}
	if ( opt.type === 'toggle' ) {
		head.insertBefore( control.el, reset );
	} else {
		root.querySelector( '.wpec__ui' )?.append( control.el );
	}
	input.addEventListener( 'change', sync );
	reset?.addEventListener( 'click', () => {
		input.value = '';
		input.dispatchEvent( new Event( 'change', { bubbles: true } ) );
	} );
	sync();
}

// State tabs are shared by admin forms and native Customizer control lists.
// Use a Kit-specific marker so the companion theme's legacy two-state tabs
// cannot hide these controls with inline display styles in shared sections.
let stateControlId = 0;
const stateGroups = new WeakMap< HTMLElement, { items: HTMLElement[]; select: ( key: string, focus?: boolean ) => void; current: () => string; host: HTMLElement } >();

function stateTabs( container: HTMLElement, items = Array.from( container.querySelectorAll< HTMLElement >( '[data-wpe-kit-tab]' ) ), customizer = false ): void {
	if ( ! items.length ) {
		return;
	}
	const previous = stateGroups.get( container );
	if ( previous && items.length === previous.items.length && items.every( ( item, index ) => item === previous.items[ index ] ) && previous.host.isConnected ) {
		return;
	}
	const selected = previous?.current() ?? 'normal';
	previous?.host.remove();
	const states = ( [ [ 'normal', 'Normal' ], [ 'hover', 'Hover' ], [ 'focus', 'Focus' ], [ 'active', 'Active' ], [ 'disabled', 'Disabled' ] ] as const ).filter( ( [ key ] ) => items.some( ( item ) => item.dataset.wpeKitTab === key ) );
	const bar = h( 'div', { class: 'wpec-seg wpec-statebar', role: 'tablist', 'aria-label': 'State' } );
	const host = customizer ? h( 'li', { class: 'wpe-ui wpe-sitekit-state-tabs' }, [ bar ] ) : bar;
	let current = states.some( ( [ key ] ) => key === selected ) ? selected : states[ 0 ]?.[ 0 ] ?? 'normal';
	const select = ( key: string, focus = false ): void => {
		current = key;
		items.forEach( ( item ) => {
			item.hidden = item.dataset.wpeKitTab !== key;
		} );
		bar.querySelectorAll< HTMLButtonElement >( 'button' ).forEach( ( button ) => {
			const active = button.dataset.state === key;
			button.classList.toggle( 'is-active', active );
			button.setAttribute( 'aria-selected', active ? 'true' : 'false' );
			button.tabIndex = active ? 0 : -1;
			if ( active && focus ) {
				button.focus();
			}
		} );
	};
	states.forEach( ( [ key, label ], index ) => {
		const controlled = items.filter( ( item ) => item.dataset.wpeKitTab === key ).map( ( item ) => {
			if ( ! item.id ) {
				let id: string;
				do {
					stateControlId += 1;
					id = `wpe-sitekit-state-control-${ stateControlId }`;
				} while ( document.getElementById( id ) );
				item.id = id;
			}
			return item.id;
		} );
		const button = h( 'button', {
			type: 'button',
			role: 'tab',
			class: 'wpec-seg__btn',
			'data-state': key,
			'aria-controls': controlled.join( ' ' ),
			text: label,
			onclick: () => select( key ),
		} );
		button.addEventListener( 'keydown', ( event: KeyboardEvent ) => {
			const next = event.key === 'Home' ? 0 : event.key === 'End' ? states.length - 1 : event.key === 'ArrowRight' ? ( index + 1 ) % states.length : event.key === 'ArrowLeft' ? ( index + states.length - 1 ) % states.length : -1;
			const state = states[ next ];
			if ( state ) {
				event.preventDefault();
				select( state[ 0 ], true );
			}
		} );
		bar.append( button );
	} );
	items[ 0 ]?.before( host );
	stateGroups.set( container, { items, select, current: () => current, host } );
	select( current );
}

function customizerStateTabs(): void {
	const groups = new Map< HTMLElement, HTMLElement[] >();
	document.querySelectorAll< HTMLElement >( '.wpe-sitekit-customizer [data-wpe-kit-tab]' ).forEach( ( field ) => {
		const item = field.closest< HTMLElement >( 'li.customize-control' );
		const parent = item?.parentElement;
		if ( ! item || ! parent ) {
			return;
		}
		item.dataset.wpeKitTab = field.dataset.wpeKitTab ?? '';
		const group = groups.get( parent ) ?? [];
		group.push( item );
		groups.set( parent, group );
	} );
	for ( const [ parent, items ] of groups ) {
		stateTabs( parent, items, true );
	}
}

function bindTabs( root: HTMLElement ): void {
	const tabs = Array.from( root.querySelectorAll< HTMLButtonElement >( '[data-wpe-tab]' ) );
	const select = ( tab: HTMLButtonElement, focus = false ): void => {
		for ( const other of tabs ) {
			const on = other === tab;
			other.classList.toggle( 'is-active', on );
			other.setAttribute( 'aria-selected', on ? 'true' : 'false' );
			other.tabIndex = on ? 0 : -1;
			const panel = document.getElementById( other.getAttribute( 'aria-controls' ) ?? '' );
			if ( panel ) {
				panel.hidden = ! on;
			}
		}
		if ( focus ) {
			tab.focus();
		}
		const url = new URL( window.location.href );
		url.searchParams.set( 'group', tab.dataset.wpeTab ?? '' );
		url.searchParams.delete( 'wpe-notice' );
		window.history.replaceState( null, '', url );
	};
	tabs.forEach( ( tab, index ) => {
		tab.addEventListener( 'click', () => select( tab ) );
		tab.addEventListener( 'keydown', ( event ) => {
			const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[ event.key ];
			if ( step ) {
				event.preventDefault();
				const next = tabs[ ( index + step + tabs.length ) % tabs.length ];
				if ( next ) {
					select( next, true );
				}
			}
		} );
	} );
}

/** "values[a][b]" style names → nested object; JSON strings are kept as strings. */
function formPayload( form: HTMLFormElement ): Record< string, unknown > {
	const out: Record< string, unknown > = {};
	for ( const [ name, value ] of new FormData( form ).entries() ) {
		if ( typeof value !== 'string' || [ 'action', '_wpnonce', '_wp_http_referer' ].includes( name ) ) {
			continue;
		}
		const keys = name.replace( /\]/g, '' ).split( '[' );
		let node = out;
		keys.forEach( ( key, index ) => {
			if ( index === keys.length - 1 ) {
				node[ key ] = value;
			} else {
				node[ key ] = ( node[ key ] as Record< string, unknown > ) ?? {};
				node = node[ key ] as Record< string, unknown >;
			}
		} );
	}
	return out;
}

function bindAjaxForm( form: HTMLFormElement ): void {
	const route = form.dataset.wpeAjaxForm ?? '';
	if ( ! ajaxConfig()?.nonces[ route ] ) {
		return; // No route available: the admin-post fallback submits normally.
	}
	form.addEventListener( 'submit', ( event ) => {
		const submitter = ( event as SubmitEvent ).submitter as HTMLButtonElement | null;
		const isReset = submitter?.hasAttribute( 'data-wpe-reset' ) ?? false;
		const type = isReset ? form.dataset.wpeResetRoute ?? '' : route;
		if ( ! type ) {
			return;
		}
		event.preventDefault();
		if ( form.classList.contains( 'is-busy' ) ) {
			return;
		}
		form.classList.add( 'is-busy' );
		ajax< { changed?: Record< string, unknown >; reload?: boolean; revision?: string; validationError?: string } >( type, formPayload( form ) )
			.then( ( result ) => {
			savedKitRevision( result?.revision );
				if ( result?.validationError ) {
					toast( result.validationError, 'error' );
					return;
				}
				if ( result?.reload ) {
					form.dispatchEvent( new Event( 'wpe-form-saved' ) );
					window.location.reload();
					return;
				}
				const count = Object.keys( result?.changed ?? {} ).length;
				toast( count ? form.dataset.saved ?? 'Saved.' : form.dataset.unchanged ?? 'Nothing changed.', count ? 'success' : 'info' );
			} )
			.catch( ( error ) => toast( error instanceof AjaxError ? error.message : 'Something went wrong.', 'error' ) )
			.finally( () => form.classList.remove( 'is-busy' ) );
	} );
}

/** Clone the inert server-rendered blank row, never a row with saved code or live dropdown state. */
function bindSnippetManager( root: HTMLElement ): void {
	const template = root.querySelector< HTMLTemplateElement >( '[data-wpe-snippet-template]' );
	const add = root.querySelector< HTMLButtonElement >( '[data-wpe-add-snippet]' );
	if ( ! template || ! add ) {
		return;
	}
	bindSnippetRemoveActions( root );
	const form = template.closest( 'form' );
	if ( ! form ) {
		return;
	}
	const toolbar = root.querySelector< HTMLElement >( '.wpe-custom-code__toolbar' );
	const dirtyNote = root.querySelector< HTMLElement >( '[data-wpe-snippet-dirty]' );
	type NativeEditor = {
		save: () => void;
		focus: () => void;
		toTextArea: () => void;
		on: ( event: 'change', listener: () => void ) => void;
		getOption: ( key: string ) => unknown;
		setOption: ( key: string, value: unknown ) => void;
	};
	const native = window as unknown as {
		wpeSnippetEditorSettings?: Record< string, Record< string, unknown > >;
		wp?: { codeEditor?: { initialize: ( area: HTMLTextAreaElement, settings: Record< string, unknown > ) => { codemirror: NativeEditor } } };
	};
	let activeEditor: NativeEditor | null = null;
	let editorRow: HTMLFieldSetElement | null = null;
	let focused: HTMLFieldSetElement | null = null;
	let dirty = false;
	const closeNative = (): void => {
		if ( activeEditor ) {
			activeEditor.save();
			activeEditor.toTextArea();
			activeEditor = null;
			editorRow = null;
		}
	};
	const setDirty = ( value: boolean ): void => {
		dirty = value;
		if ( dirtyNote ) dirtyNote.hidden = ! value;
	};
	const search = root.querySelector< HTMLInputElement >( '[data-wpe-snippet-search]' );
	const status = root.querySelector< HTMLSelectElement >( '[data-wpe-snippet-status]' );
	const typeFilter = root.querySelector< HTMLSelectElement >( '[data-wpe-snippet-type]' );
	const locationFilter = root.querySelector< HTMLSelectElement >( '[data-wpe-snippet-location]' );
	const count = root.querySelector< HTMLElement >( '[data-wpe-snippet-count]' );
	const empty = root.querySelector< HTMLElement >( '[data-wpe-snippet-empty]' );
	const resetFilters = root.querySelector< HTMLButtonElement >( '[data-wpe-snippet-filter-reset]' );
	const clearFilters = (): void => {
		if ( search ) search.value = '';
		if ( status ) status.value = 'all';
		if ( typeFilter ) typeFilter.value = 'all';
		if ( locationFilter ) locationFilter.value = 'all';
	};
	const updateCounts = ( select: HTMLSelectElement | null, counts: Map< string, number >, total: number ): void => {
		for ( const option of Array.from( select?.options ?? [] ) ) {
			const label = option.dataset.baseLabel ?? option.textContent ?? '';
			option.dataset.baseLabel = label;
			option.textContent = `${ label } (${ option.value === 'all' ? total : counts.get( option.value ) ?? 0 })`;
		}
	};
	const filter = (): void => {
		const query = search?.value.trim().toLocaleLowerCase() ?? '';
		let total = 0;
		let visible = 0;
		const statusCounts = new Map< string, number >();
		const typeCounts = new Map< string, number >();
		const locationCounts = new Map< string, number >();
		const increment = ( counts: Map< string, number >, key: string ): void => {
			counts.set( key, ( counts.get( key ) ?? 0 ) + 1 );
		};
		root.querySelectorAll< HTMLFieldSetElement >( '[data-wpe-snippet-row]:not([data-wpe-snippet-new])' ).forEach( ( row ) => {
			total++;
			const title = row.querySelector< HTMLInputElement >( 'input[name$="[title]"]' )?.value ?? '';
			const type = row.querySelector< HTMLSelectElement >( 'select[name$="[type]"]' )?.value ?? '';
			const location = row.querySelector< HTMLSelectElement >( 'select[name$="[location]"]' )?.value ?? '';
			const active = row.querySelector< HTMLInputElement >( 'input[type="checkbox"][name$="[enabled]"]' )?.checked ?? false;
			increment( statusCounts, active ? 'active' : 'inactive' );
			increment( typeCounts, type );
			increment( locationCounts, location );
			const matches = ( ! query || ( title + ' ' + type ).toLocaleLowerCase().includes( query ) )
				&& ( ! status || status.value === 'all' || ( active ? 'active' : 'inactive' ) === status.value )
				&& ( ! typeFilter || typeFilter.value === 'all' || type === typeFilter.value )
				&& ( ! locationFilter || locationFilter.value === 'all' || location === locationFilter.value );
			row.hidden = focused ? focused !== row : ! matches;
			if ( matches ) visible++;
		} );
		root.querySelectorAll< HTMLFieldSetElement >( '[data-wpe-snippet-new]' ).forEach( ( row ) => {
			row.hidden = focused !== null && focused !== row;
		} );
		root.querySelectorAll< HTMLButtonElement >( '[data-wpe-snippet-focus]' ).forEach( ( button ) => {
			const selected = focused !== null && button.closest( '[data-wpe-snippet-row]' ) === focused;
			button.hidden = false;
			button.setAttribute( 'aria-pressed', selected ? 'true' : 'false' );
			button.textContent = selected ? button.dataset.backLabel ?? '' : button.dataset.editLabel ?? '';
		} );
		root.querySelectorAll< HTMLButtonElement >( '[data-wpe-snippet-syntax]' ).forEach( ( button ) => {
			const row = button.closest< HTMLFieldSetElement >( '[data-wpe-snippet-row]' );
			const type = row?.querySelector< HTMLSelectElement >( 'select[name$="[type]"]' )?.value ?? '';
			const enabled = row === editorRow && activeEditor !== null;
			button.hidden = row !== focused || ! native.wp?.codeEditor || ! native.wpeSnippetEditorSettings?.[ type ];
			button.setAttribute( 'aria-pressed', enabled ? 'true' : 'false' );
			button.textContent = enabled ? button.dataset.offLabel ?? '' : button.dataset.onLabel ?? '';
		} );
		if ( toolbar ) toolbar.hidden = focused !== null;
		add.hidden = focused !== null;
		updateCounts( status, statusCounts, total );
		updateCounts( typeFilter, typeCounts, total );
		updateCounts( locationFilter, locationCounts, total );
		if ( resetFilters ) {
			resetFilters.hidden = false;
			resetFilters.disabled = ! query && [ status, typeFilter, locationFilter ].every( ( select ) => ! select || select.value === 'all' );
		}
		if ( count ) count.textContent = `${ visible } of ${ total } saved snippets`;
		if ( empty ) empty.hidden = focused !== null || visible !== 0 || total === 0;
		form.classList.toggle( 'is-snippet-focused', focused !== null );
	};
	search?.addEventListener( 'input', filter );
	status?.addEventListener( 'change', filter );
	typeFilter?.addEventListener( 'change', filter );
	locationFilter?.addEventListener( 'change', filter );
	resetFilters?.addEventListener( 'click', () => {
		clearFilters();
		filter();
		search?.focus();
	} );
	const changed = ( event: Event ): void => {
		if ( event.target instanceof HTMLElement && event.target.closest( '[data-wpe-snippet-row]' ) ) {
			if ( event.target.matches( 'select[name$="[type]"]' ) ) closeNative();
			setDirty( true );
			filter();
		}
	};
	root.addEventListener( 'input', changed );
	root.addEventListener( 'change', changed );
	form.addEventListener( 'click', ( event ) => {
		const button = event.target instanceof Element ? event.target.closest< HTMLButtonElement >( '[data-wpe-snippet-focus], [data-wpe-snippet-syntax]' ) : null;
		const row = button?.closest< HTMLFieldSetElement >( '[data-wpe-snippet-row]' );
		if ( ! button || ! row ) return;
		if ( button.hasAttribute( 'data-wpe-snippet-syntax' ) ) {
			const area = row.querySelector< HTMLTextAreaElement >( 'textarea[name$="[code]"]' );
			const type = row.querySelector< HTMLSelectElement >( 'select[name$="[type]"]' )?.value ?? '';
			const settings = native.wpeSnippetEditorSettings?.[ type ];
			if ( activeEditor ) {
				closeNative();
				area?.focus();
			} else if ( area && settings && native.wp?.codeEditor ) {
				activeEditor = native.wp.codeEditor.initialize( area, settings ).codemirror;
				editorRow = row;
				const cm = activeEditor;
				cm.on( 'change', () => {
					cm.save();
					area.dispatchEvent( new Event( 'input', { bubbles: true } ) );
				} );
				const save = (): void => {
					cm.save();
					if ( ! form.classList.contains( 'is-busy' ) ) form.requestSubmit();
				};
				cm.setOption( 'extraKeys', { ...( cm.getOption( 'extraKeys' ) as Record< string, unknown > | null ), 'Ctrl-S': save, 'Cmd-S': save } );
				cm.focus();
			}
			filter();
			return;
		}
		closeNative();
		focused = focused === row ? null : row;
		if ( ! focused ) {
			// A renamed/retagged row may no longer match the old filter.
			clearFilters();
		}
		filter();
		if ( focused ) row.querySelector< HTMLTextAreaElement >( 'textarea[name$="[code]"]' )?.focus();
		else button.focus();
	} );
	// Do not clear the dirty state until the AJAX save actually succeeds.
	form.addEventListener( 'wpe-form-saved', () => setDirty( false ) );
	form.addEventListener( 'submit', ( event ) => {
		if ( ! event.defaultPrevented ) setDirty( false ); // Native admin-post fallback.
	} );
	form.addEventListener( 'invalid', () => {
		closeNative();
		focused = null;
		clearFilters();
		filter();
	}, true );
	window.addEventListener( 'beforeunload', ( event ) => {
		if ( dirty ) {
			event.preventDefault();
			event.returnValue = '';
		}
	} );
	form.addEventListener( 'keydown', ( event ) => {
		if ( ( event.ctrlKey || event.metaKey ) && ! event.altKey && event.key.toLowerCase() === 's' ) {
			event.preventDefault();
			if ( ! form.classList.contains( 'is-busy' ) ) form.requestSubmit();
		}
	} );
	filter();
	let next = Number( template.dataset.nextIndex ?? '0' );
	add.hidden = false;
	add.addEventListener( 'click', () => {
		const fragment = template.content.cloneNode( true ) as DocumentFragment;
		const index = String( next++ );
		for ( const element of fragment.querySelectorAll( '[name], [id], [for]' ) ) {
			for ( const attr of [ 'name', 'id', 'for' ] ) {
				const value = element.getAttribute( attr );
				if ( value?.includes( '__index__' ) ) {
					element.setAttribute( attr, value.replace( '__index__', index ) );
				}
			}
		}
		const title = fragment.querySelector< HTMLInputElement >( 'input[name$="[title]"]' );
		template.before( fragment );
		setDirty( true );
		title?.focus();
		filter();
	} );
}

/** Present the existing remove-on-save checkbox as a clear, reversible row action. */
function bindSnippetRemoveActions( root: ParentNode ): void {
	root.querySelectorAll< HTMLFieldSetElement >( '.wpe-ui-sitekit__snippet' ).forEach( ( row ) => {
		const checkbox = row.querySelector< HTMLInputElement >( 'input[type="checkbox"][name$="[remove]"]' );
		if ( ! checkbox || row.dataset.removeAction ) {
			return;
		}
		row.dataset.removeAction = '1';
		const oldLabel = checkbox.closest( 'label' );
		if ( oldLabel ) {
			oldLabel.hidden = true;
		}
		const notice = h( 'p', { class: 'wpe-ui-sitekit__snippet-remove-note', text: 'This snippet will be removed when you save.' } );
		notice.hidden = ! checkbox.checked;
		const action = h( 'button', {
			type: 'button',
			class: 'wpe-ui-sitekit__snippet-remove',
			'aria-pressed': checkbox.checked ? 'true' : 'false',
			text: checkbox.checked ? 'Undo removal' : 'Remove snippet',
			onclick: () => {
				checkbox.checked = ! checkbox.checked;
				checkbox.dispatchEvent( new Event( 'change', { bubbles: true } ) );
			},
		} );
		const sync = (): void => {
			row.classList.toggle( 'is-removal-pending', checkbox.checked );
			action.textContent = checkbox.checked ? 'Undo removal' : 'Remove snippet';
			action.setAttribute( 'aria-pressed', checkbox.checked ? 'true' : 'false' );
			notice.hidden = ! checkbox.checked;
		};
		checkbox.addEventListener( 'change', sync );
		row.querySelector( '.wpe-ui-sitekit__row' )?.append( action );
		row.append( notice );
		sync();
	} );
}

export function initSiteKit(): void {
	bindLegacyImportPanel( document.querySelector< HTMLElement >( '[data-wpe-legacy-import]' ) );
	const root = document.querySelector< HTMLElement >( '.wpe-ui-sitekit' );
	if ( ! root ) {
		return;
	}
	try {
		const config = JSON.parse( document.getElementById( 'wpe-controls-config' )?.textContent ?? '{}' ) as ControlsConfig;
		configure( config );
		startKitSync( config );
	} catch {
		configure( {} );
	}
	root.querySelectorAll< HTMLElement >( '.wpec[data-wpec]' ).forEach( bindField );
	root.querySelectorAll< HTMLFormElement >( 'form[data-wpe-ajax-form]' ).forEach( ( form ) => {
		stateTabs( form );
		bindAjaxForm( form );
	} );
	bindTabs( root );
	bindSnippetManager( root );
	setDevice( 'desktop' );
}


type CustomizeSetting = {
	get: () => unknown;
	set: ( value: string ) => void;
	bind: ( callback: ( value: unknown ) => void ) => void;
};
type CustomizeApi = ( ( id: string, callback: ( setting: CustomizeSetting ) => void ) => void ) & {
	bind: ( event: string, callback: () => void ) => void;
	previewedDevice?: CustomizeSetting;
};

/** WordPress owns changesets, preview and publishing; controls only edit its settings. */
export function initSiteKitCustomizer(): void {
	const api = ( window as unknown as { wp?: { customize?: CustomizeApi } } ).wp?.customize;
	if ( ! api ) {
		return;
	}
	try {
		const config = JSON.parse( document.getElementById( 'wpe-controls-config' )?.textContent ?? '{}' ) as ControlsConfig;
		configure( config );
		startKitSync( config );
		api.bind( 'saved', () => { void refreshSavedKitRevision(); } );
	} catch {
		configure( {} );
	}
	const encode = ( value: unknown ): string => {
		if ( value === true ) {
			return '1';
		}
		if ( value === false || value === null || value === undefined ) {
			return '';
		}
		return typeof value === 'object' ? JSON.stringify( value ) : String( value );
	};
	// WordPress keeps its native device buttons. A shared field's configured
	// width uses the desktop canvas, constrained by the available preview area.
	let syncing = false;
	const preview = document.getElementById( 'customize-preview' );
	const clearPreview = (): void => {
		if ( preview?.dataset.wpeKitPreview ) {
			preview.style.width = '';
			preview.style.left = '';
			preview.style.marginLeft = '';
			delete preview.dataset.wpeKitPreview;
		}
	};
	document.addEventListener( 'wpe-legacy-preview-claim', () => {
		if ( ! preview?.dataset.wpeKitPreview ) {
			return;
		}
		syncing = true;
		try {
			clearPreview();
			setDevice( 'desktop' );
		} finally {
			syncing = false;
		}
	} );
	observeDevice( ( device, width ) => {
		if ( syncing || ! preview ) {
			return;
		}
		syncing = true;
		try {
			document.dispatchEvent( new Event( 'wpe-sitekit-preview-claim' ) );
			if ( api.previewedDevice?.get() !== 'desktop' ) {
				api.previewedDevice?.set( 'desktop' );
			}
			clearPreview();
			if ( device !== 'desktop' && width > 0 ) {
				preview.dataset.wpeKitPreview = device;
				preview.style.width = `min(100%, ${ width }px)`;
				preview.style.left = '50%';
				preview.style.marginLeft = `max(-50%, -${ width / 2 }px)`;
			}
		} finally {
			syncing = false;
		}
	} );
	let nativeBound = false;
	const bindNative = (): void => {
		if ( nativeBound || ! api.previewedDevice ) {
			return;
		}
		nativeBound = true;
		api.previewedDevice.bind( ( value ) => {
			if ( syncing ) {
				return;
			}
			syncing = true;
			try {
				clearPreview();
				const requested = typeof value === 'string' ? value : 'desktop';
				const selected = setDevice( requested );
				// Native device buttons remain available even when the corresponding
				// Kit breakpoint is disabled. Keep preview and field selection aligned.
				if ( selected !== requested ) {
					api.previewedDevice?.set( 'desktop' );
				}
			} finally {
				syncing = false;
			}
		} );
	};
	bindNative();
	api.bind( 'ready', bindNative );
	// Custom widths use WordPress' desktop mode internally. Clicking its already
	// selected Desktop button does not emit a Value change, so handle that intent.
	document.addEventListener( 'click', ( event ) => {
		if ( preview?.dataset.wpeKitPreview && event.target instanceof Element && event.target.closest( '.wp-full-overlay-footer .devices button[data-device="desktop"]' ) ) {
			setDevice( 'desktop' );
		}
	}, true );
	api( 'wpessential_site_kit[values][breakpoints]', ( setting ) => {
		updateBreakpoints( encode( setting.get() ) );
		setting.bind( ( value ) => updateBreakpoints( encode( value ) ) );
	} );
	const attach = (): void => {
		document.querySelectorAll< HTMLElement >( '.wpe-sitekit-customizer[data-wpe-setting]' ).forEach( ( wrapper ) => {
			if ( wrapper.dataset.bound ) {
				return;
			}
			const root = wrapper.querySelector< HTMLElement >( '.wpec[data-wpec]' );
			const input = root?.querySelector< HTMLInputElement >( '.wpec__value' );
			if ( ! root || ! input ) {
				return;
			}
			wrapper.dataset.bound = '1';
			api( wrapper.dataset.wpeSetting ?? '', ( setting ) => {
				input.value = encode( setting.get() );
				if ( ( wrapper.dataset.wpeSetting ?? '' ).endsWith( '[values][breakpoints]' ) ) updateBreakpoints( input.value );
				bindField( root );
				input.addEventListener( 'change', () => {
					if ( input.value !== encode( setting.get() ) ) {
						setting.set( input.value );
					}
				} );
				setting.bind( ( value ) => {
					const next = encode( value );
					if ( input.value !== next ) {
						input.value = next;
						input.dispatchEvent( new Event( 'change', { bubbles: true } ) );
					}
				} );
			} );
		} );
	};
	const refresh = (): void => {
		attach();
		customizerStateTabs();
	};
	refresh();
	new MutationObserver( refresh ).observe( document.body, { childList: true, subtree: true } );
	setDevice( 'desktop' );
}
