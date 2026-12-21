import { copyText } from './clipboard';
export interface CellConfig {
	key: string;
	type: string;
	copyLabel?: string;
}
export type CellRenderer = ( config: CellConfig, value: string ) => HTMLTableCellElement;

const renderers = new Map<string, CellRenderer>();

/** Trusted source extensions only; JSON chooses IDs and cannot register executable behavior. */
export function registerCellRenderer( id: string, renderer: CellRenderer ): void {
	if ( !/^[a-z][a-z0-9-]*$/.test( id ) || renderers.has( id ) ) throw new Error( 'Invalid or duplicate cell renderer.' );
	renderers.set( id, renderer );
}

registerCellRenderer( 'text', ( config, value ) => {
	const cell = document.createElement( 'td' );
	cell.dataset.wpeColumn = config.key;
	cell.textContent = value || '—';
	return cell;
} );

// Keep the supplied wall-clock time. No browser timezone conversion.
registerCellRenderer( 'datetime-minute', ( config, value ) =>
	renderTableCell( { ...config, type: 'text' }, value.replace( 'T', ' ' ).slice( 0, 16 ) )
);

registerCellRenderer( 'copyable', ( config, value ) => {
	const cell = document.createElement( 'td' );
	cell.dataset.wpeColumn = config.key;
	cell.append( document.createTextNode( value || '—' ) );
	if ( value !== '' ) {
		const copy = document.createElement( 'button' );
		copy.type = 'button';
		copy.className = 'wpe-ui-button wpe-ui-button--secondary wpe-ui-button--sm wpe-copy';
		copy.textContent = 'Copy';
		copy.setAttribute( 'aria-label', `Copy ${ config.copyLabel ?? 'value' } ${ value }` );
		copy.addEventListener( 'click', async () => {
			if ( await copyText( copy, value ) ) {
				copy.textContent = 'Copied';
				copy.setAttribute( 'aria-label', `Copied ${ config.copyLabel ?? 'value' } ${ value }` );
			} else {
				const manual = document.createElement( 'input' );
				manual.readOnly = true;
				manual.value = value;
				manual.setAttribute( 'aria-label', 'Press Ctrl or Cmd+C to copy' );
				cell.prepend( manual );
				manual.focus();
				manual.select();
				copy.textContent = 'Ctrl/Cmd+C';
				copy.setAttribute( 'aria-label', 'Press Ctrl or Cmd+C to copy ' + ( config.copyLabel ?? 'value' ) );
				manual.onblur = () => { manual.remove(); copy.textContent = 'Copy'; copy.setAttribute( 'aria-label', 'Copy ' + ( config.copyLabel ?? 'value' ) + ' ' + value ); };
			}
		} );
		cell.append( document.createTextNode( ' ' ), copy );
	}
	return cell;
} );

/** Unknown types degrade to the same safe text cell; values are never HTML. */
export function renderTableCell( config: CellConfig, value: string ): HTMLTableCellElement {
	const renderer = renderers.get( config.type ) ?? renderers.get( 'text' );
	if ( !renderer ) throw new Error( 'Text renderer unavailable.' );
	return renderer( config, value );
}

/** Keep column order and cell identities aligned for local and remote lists. */
export function appendTableCells(
	row: HTMLTableRowElement,
	columns: ReadonlyArray<{ key: string; type?: string; copyLabel?: string }>,
	resolve: ( key: string ) => string | HTMLTableCellElement
): void {
	for ( const column of columns ) {
		const value = resolve( column.key );
		const cell = typeof value === 'string'
			? renderTableCell( { ...column, type: column.type ?? 'text' }, value )
			: value;
		cell.dataset.wpeColumn = column.key;
		row.append( cell );
	}
}
