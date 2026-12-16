import { rowActions, runLifecycle, type LifecycleDefinition, type LifecycleAction } from './lifecycle';
import { ajaxConfig } from './ajax';
import { renderTableCell } from './table-cell';
import { customCodeListingSchema, languages, hooks, customCodeListControls } from './custom-code-listing-schema';
import { ajax } from './ajax';
import { enhanceTable, type RemoteTableRequest, type RemoteTableResult } from './table';

type CustomCodeListItem = Record< string, unknown >;

type CustomCodeListResponse = {
	items: CustomCodeListItem[];
	page: number;
	per_page: number;
	total: number;
	total_pages: number;
	views: Record< string, number >;
};

const route = 'custom-code.list';

const statusLabels: Record< string, string > = {
	active: 'Active',
	inactive: 'Inactive',
	draft: 'Draft',
	trash: 'Trash',
	locked: 'Locked',
};



function value( item: CustomCodeListItem, key: string ): string {
	const raw = item[ key ];
	return typeof raw === 'string' || typeof raw === 'number' ? String( raw ) : '';
}

function displayDate( input: string ): string {
	return input === '' ? '—' : input.replace( 'T', ' ' ).slice( 0, 16 );
}

function columnIndex( key: string ): number {
	const index = customCodeListingSchema.columns.findIndex( ( column ) => column.key === key );
	if ( index < 0 ) throw new Error( 'Listing control references an unknown column.' );
	return index;
}

function renderRow( item: CustomCodeListItem ): HTMLTableRowElement {
	const row = document.createElement( 'tr' );
	row.dataset.wpeCustomCodeRow = '1';
	row.dataset.wpeId = value( item, 'id' );
	const language = value( item, 'language' );
	const hook = value( item, 'hook_location' );
	const status = item.is_locked === true ? 'locked' : value( item, 'status' );
	const authorId = value( item, 'author_id' );
	const breakpoints = Number( item.breakpoint_count ?? 0 );
	const targets = Number( item.target_count ?? 0 );

	const tags = Array.isArray( item.tags ) ? item.tags.filter( ( tag ): tag is string => typeof tag === 'string' ) : [];
	const presentation: Record<string, string> = {
		language: languages[ language ] ?? language,
		devices: breakpoints > 0 ? `${ breakpoints } selected` : '—',
		hook_location: hooks[ hook ] ?? hook,
		display_on: targets > 0 ? `${ targets } conditions` : '—',
		tags: tags.join( ', ' ),
		by: authorId !== '' ? `User #${ authorId }` : '—',
		status: statusLabels[ status ] ?? status,
		date: displayDate( value( item, 'activated_at' ) ),
		created_at: displayDate( value( item, 'created_at' ) ),
	};
	for ( const column of customCodeListingSchema.columns ) {
		row.append( renderTableCell( { key: column.key, type: column.type ?? 'text',
			...( column.copyLabel === undefined ? {} : { copyLabel: column.copyLabel } ) },
			presentation[ column.key ] ?? value( item, column.key ) ) );
	}
	return row;
}

function requestPayload( request: RemoteTableRequest ): Record< string, unknown > {
	const payload: Record< string, unknown > = {
		page: request.page,
		per_page: request.perPage,
		view: request.view,
	};
	if ( request.query !== '' ) payload.search = request.query;
	for ( const filter of customCodeListControls.selects ) {
		const selected = request.filters[ columnIndex( filter.key ) ];
		if ( selected ) payload[ filter.key ] = selected;
	}
	const priorityRange = request.ranges.priority;
	if ( priorityRange?.min !== undefined && priorityRange.min !== '' ) payload.priority_min = Number( priorityRange.min );
	if ( priorityRange?.max !== undefined && priorityRange.max !== '' ) payload.priority_max = Number( priorityRange.max );
	if ( request.date !== '' ) {
		payload.activated_from = request.date;
		payload.activated_to = request.date;
	} else {
		if ( request.dateFrom !== '' ) payload.activated_from = request.dateFrom;
		if ( request.dateTo !== '' ) payload.activated_to = request.dateTo;
	}
	if ( request.sort ) {
		const key = customCodeListingSchema.columns[ request.sort.column ]?.key;
		const orderBy = customCodeListControls.sortable.find( ( entry ) => entry.key === key )?.field;
		if ( orderBy ) {
			payload.order_by = orderBy;
			payload.order = request.sort.direction === 'descending' ? 'DESC' : 'ASC';
		}
	}
	return payload;
}

async function loadPage( request: RemoteTableRequest ): Promise< RemoteTableResult > {
	const result = await ajax< CustomCodeListResponse >( route, requestPayload( request ) );
	return {
		items: result.items,
		total: result.total,
		page: result.page,
		perPage: result.per_page,
		totalPages: result.total_pages,
		views: result.views,
	};
}

/** Connects Custom Code to the shared CPT list table with true database pagination. */
export function initCustomCodeList(): void {
	for ( const table of Array.from( document.querySelectorAll< HTMLTableElement >( '[data-wpe-custom-code-list]' ) ) ) {
		if ( table.dataset.wpeCustomCodeLifecycle === 'ready' ) continue;
		table.dataset.wpeCustomCodeLifecycle = 'ready';
		const panel = table.closest< HTMLElement >( '[data-wpe-custom-code-list-panel]' );
		const settingsButton = panel?.querySelector< HTMLButtonElement >( '[data-wpe-table-settings-button]' ) ?? null;
		const settingsPanel = panel?.querySelector< HTMLElement >( '[data-wpe-table-settings-panel]' ) ?? null;
		const records = new WeakMap<HTMLTableRowElement, LifecycleDefinition>();
		const feedback = document.createElement( 'p' );
		feedback.setAttribute( 'role', 'status' );
		feedback.textContent = 'Managed records only. Runtime execution still uses the legacy editor.';
		table.before( feedback );
		let busy = false;
		const allowed = ( action: string, definition: LifecycleDefinition ): boolean =>
			action === 'unlock' ? definition.payload.locked === true :
			action === 'restore' ? definition.payload.trashed === true && definition.payload.locked !== true :
			( action === 'lock' || action === 'trash' ) && definition.payload.trashed !== true && definition.payload.locked !== true;
		const execute = async ( action: string, ids: string[] ): Promise<void> => {
			if ( busy || ![ 'lock', 'unlock', 'trash', 'restore' ].includes( action ) ) return;
			busy = true;
			table.setAttribute( 'aria-busy', 'true' );
			try {
				const selectedIds = new Set( ids );
				const selected = Array.from( table.querySelectorAll<HTMLTableRowElement>( 'tbody > tr[data-wpe-custom-code-row]' ) )
					.filter( ( row ) => ! row.hidden )
					.map( ( row ) => records.get( row ) )
					.filter( ( record ): record is LifecycleDefinition => !!record && selectedIds.has( record.id ) && allowed( action, record ) );
				const changed = await runLifecycle( action as LifecycleAction, selected, {
					noun: { one: 'managed snippet', many: 'managed snippets' },
					confirmationMessage: { trash: 'This managed record moves to the Trash and can be restored as a draft. Legacy snippet execution is unaffected.' },
					send: async ( operation, record ) => {
						const result = await ajax<{id:string;revision:number;status:string;is_locked:boolean}>( 'custom-code.lifecycle', {
							id: record.id, expected_revision: record.revision, operation,
						} );
						const expectedStatus = operation === 'trash' ? 'trash' : operation === 'restore' ? 'draft' : record.status;
						const expectedLock = operation === 'lock' ? true : operation === 'unlock' ? false : record.payload.locked === true;
						if ( !result || result.id !== record.id || !Number.isInteger( result.revision )
							|| result.revision !== record.revision + 1 || result.status !== expectedStatus
							|| result.is_locked !== expectedLock ) throw new Error( 'Invalid lifecycle response. Refresh and retry.' );
						record.revision = result.revision;
						record.status = result.status;
						record.payload.locked = result.is_locked;
						record.payload.trashed = result.status === 'trash';
					},
				} );
				feedback.textContent = changed > 0 ? `${ changed } managed records updated.` : 'No records changed.';
			} catch ( error ) {
				feedback.textContent = error instanceof Error ? error.message : 'Action failed. Refresh and retry.';
			} finally {
				busy = false;
				table.removeAttribute( 'aria-busy' );
				table.dispatchEvent( new Event( 'wpe-table-refresh' ) );
			}
		};
		table.addEventListener( 'click', ( event ) => {
			const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>( '[data-wpe-row-action]' ) : null;
			if ( target ) void execute( target.dataset.wpeRowAction ?? '', [ target.dataset.wpeRowId ?? '' ] );
		} );
		const canMutate = !!ajaxConfig()?.nonces[ 'custom-code.lifecycle' ];
		enhanceTable( table, {
			rowSelector: 'tbody > tr[data-wpe-custom-code-row]',
			itemsLabel: customCodeListingSchema.itemsLabel,
			perPage: customCodeListingSchema.perPage,
			columns: customCodeListingSchema.columns,
			settingsButton,
			settingsPanel,
			views: customCodeListControls.statuses.map( ( status ) => ( { ...status, match: () => true } ) ),
			filters: customCodeListControls.selects.map( ( filter ) => ( {
				column: columnIndex( filter.key ), label: filter.label, visible: filter.visible, values: filter.values,
			} ) ),
			ranges: customCodeListControls.ranges,
			dateFilter: { column: columnIndex( customCodeListControls.date.key ), label: customCodeListControls.date.label, visible: customCodeListControls.date.visible },
			dateRange: { column: columnIndex( customCodeListControls.dateRange.key ), label: customCodeListControls.dateRange.label, visible: customCodeListControls.dateRange.visible },
			sortable: customCodeListControls.sortable.map( ( sort ) => ( { column: columnIndex( sort.key ), numeric: sort.numeric } ) ),
			...( canMutate ? { bulk: {
				actions: ( view: string ): Array<[string,string]> => view === 'trash' ? [['restore','Restore']] : [['lock','Lock'],['unlock','Unlock'],['trash','Move to Trash']],
				run: execute,
				idOf: ( row: HTMLTableRowElement ): string => row.dataset.wpeId ?? '',
				canApply: ( action: string, row: HTMLTableRowElement ): boolean => {
					const record = records.get( row );
					return !!record && allowed( action, record );
				},
			} } : {} ),
			remote: {
				load: loadPage,
				renderRow: ( item ) => {
					const row = renderRow( item );
					const definition: LifecycleDefinition = {
						id: value( item, 'id' ), revision: Number( item.revision_no ),
						status: value( item, 'status' ),
						payload: { locked: item.is_locked === true, trashed: item.status === 'trash' },
					};
					records.set( row, definition );
					if ( canMutate ) {
						const actions = rowActions( definition );
						actions.querySelectorAll<HTMLButtonElement>( 'button' ).forEach( ( button ) => {
							if ( !allowed( button.dataset.wpeRowAction ?? '', definition ) ) button.remove();
						} );
						for ( const node of Array.from( actions.childNodes ) ) if ( node.nodeType === Node.TEXT_NODE ) node.remove();
						row.querySelector( '[data-wpe-column="name"]' )?.append( actions );
					}
					return row;
				},
				maxPerPage: 100,
				maxSearchLength: 120,
			},
		} );
	}
}
