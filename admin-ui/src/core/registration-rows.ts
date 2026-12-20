import { registrationSchema } from './builder-listing';
import { icon } from './controls';
import { markRow, rowActions, type LifecycleDefinition } from './lifecycle';
import { statusCell } from './status-pill';
import { appendTableCells } from './table-cell';

function titleCell( definition: LifecycleDefinition ): HTMLTableCellElement {
	const cell = document.createElement( 'td' );
	cell.tabIndex = 0;
	const title = document.createElement( 'strong' );
	title.textContent = typeof definition.payload.name === 'string' ? definition.payload.name : '';
	cell.append( title );
	if ( definition.status === 'disabled' ) {
		const inactive = document.createElement( 'span' );
		inactive.className = 'wpe-ui-inactive-badge';
		inactive.innerHTML = icon( 'eye-off', 16 );
		inactive.append( document.createTextNode( 'Inactive' ) );
		cell.append( document.createElement( 'br' ), inactive );
	}
	if ( definition.payload.locked === true ) {
		const badge = document.createElement( 'span' );
		badge.className = 'wpe-ui-lock-badge';
		badge.textContent = 'Locked';
		cell.append( ' ', badge );
	}
	cell.append( rowActions( definition ) );
	return cell;
}

export function renderRegistrationRows<T extends LifecycleDefinition>(
	definitions: T[],
	config: Parameters<typeof registrationSchema>[0] & { keyField: string; empty: string },
	related: ( definition: T, key: string ) => HTMLTableCellElement
): void {
	const prefix = 'wpessential-' + config.prefix;
	const rows = document.getElementById( prefix + '-rows' );
	if ( !( rows instanceof HTMLTableSectionElement ) ) return;
	const existing = Array.from( rows.querySelectorAll( '[data-wpe-existing]' ) );
	const { columns } = registrationSchema( config );
	const fragment = document.createDocumentFragment();
	if ( !definitions.length && !existing.length ) {
		const row = document.createElement( 'tr' );
		row.setAttribute( 'data-' + prefix + '-empty', '' );
		const cell = row.insertCell();
		cell.textContent = config.empty;
		cell.colSpan = columns.length;
		fragment.append( row );
	}
	let counts: Record<string, unknown> = {};
	try {
		const raw = document.getElementById( prefix + '-table' )?.getAttribute( 'data-' + prefix + '-counts' );
		counts = JSON.parse( raw || '{}' ) ?? {};
	} catch { /* Missing counts default to zero. */ }
	for ( const definition of definitions ) {
		const row = document.createElement( 'tr' );
		row.setAttribute( 'data-' + prefix + '-row', definition.id );
		const raw = definition.payload[ config.keyField ];
		const key = typeof raw === 'string' ? raw : '';
		const metadata = definition as T & { created_by?: unknown; updated_at?: unknown; created_at?: unknown };
		const values: Record<string, unknown> = {
			key, description: definition.payload.description, revision: String( definition.revision ),
			by: metadata.created_by, date: metadata.updated_at, created: metadata.created_at,
			[ config.count ]: String( counts[ key ] ?? 0 ),
		};
		appendTableCells( row, columns, column => {
			if ( column === 'name' ) return titleCell( definition );
			if ( column === 'status' ) return statusCell( definition.status );
			if ( column === config.related ) return related( definition, key );
			const value = values[ column ];
			// Registration tables leave empty descriptions and keys blank.
			if ( value === '' || ( column === 'description' && typeof value !== 'string' ) ) {
				return document.createElement( 'td' );
			}
			return typeof value === 'string' ? value : '—';
		} );
		markRow( row, definition );
		fragment.append( row );
	}
	// Keep server-rendered WordPress, plugin and theme rows across refreshes.
	// The table enhancer initializes managed rows before discovering built-ins.
	rows.replaceChildren( fragment );
	queueMicrotask( () => rows.append( ...existing ) );
}
