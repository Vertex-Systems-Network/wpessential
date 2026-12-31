/** Progressive enhancement for native form rows. No cloning or renaming inputs. */
export function mountRowSections(): void {
	for ( const table of Array.from( document.querySelectorAll<HTMLTableElement>( 'table[data-wpe-sections]' ) ) ) {
		if ( table.dataset.wpeSections === 'ready' ) continue;
		const groups = new Map<HTMLTableRowElement, HTMLTableRowElement[]>();
		let rows: HTMLTableRowElement[] | undefined;
		for ( const row of Array.from( table.rows ) ) {
			if ( row.hasAttribute( 'data-wpe-section' ) ) {
				rows = [];
				groups.set( row, rows );
			} else if ( row.hasAttribute( 'data-wpe-section-end' ) ) {
				rows = undefined;
			} else rows?.push( row );
		}
		if ( ! groups.size ) continue;
		const bar = document.createElement( 'div' );
		bar.setAttribute( 'role', 'group' );
		const all = table.dataset.wpeSections || 'All sections';
		bar.setAttribute( 'aria-label', all );
		const buttons = new Map<HTMLTableRowElement | null, HTMLButtonElement>();
		const show = ( active: HTMLTableRowElement | null ): void => {
			for ( const [ key, button ] of buttons ) button.setAttribute( 'aria-pressed', String( active === key ) );
			for ( const [ key, members ] of groups ) {
				for ( const member of [ key, ...members ] ) member.hidden = active !== null && active !== key;
			}
		};
		for ( const key of [ null, ...groups.keys() ] ) {
			const button = document.createElement( 'button' );
			button.type = 'button';
			button.className = 'button';
			button.textContent = key?.dataset.wpeSection || key?.textContent?.trim() || all;
			button.addEventListener( 'click', () => show( key ) );
			button.addEventListener( 'keydown', event => {
				if ( ! [ 'ArrowLeft', 'ArrowRight', 'Home', 'End' ].includes( event.key ) ) return;
				event.preventDefault();
				const list = Array.from( buttons.values() );
				const next = event.key === 'Home' ? 0 : event.key === 'End' ? list.length - 1 :
					( list.indexOf( button ) + ( event.key === 'ArrowRight' ? 1 : -1 ) + list.length ) % list.length;
				list[ next ]?.focus();
			} );
			buttons.set( key, button );
			bar.append( button, ' ' );
		}
		table.addEventListener( 'invalid', () => show( null ), true );
		table.before( bar );
		table.dataset.wpeSections = 'ready';
		show( null );
	}
}
