import { confirmDialog } from './dialog';

type Correction = { proposal?: string; message: string };
export type Checker = ( source: string ) => Correction | Promise<Correction>;

/** The checker proposes text. Only a confirmed, current proposal may modify the editor. */
export function bindCorrections(
	parent: HTMLElement, language: HTMLSelectElement, checks: ReadonlyMap<string, Checker>,
	read: () => string, write: ( value: string ) => void,
) {
	const check = document.createElement( 'button' );
	const undo = document.createElement( 'button' );
	const note = document.createElement( 'span' );
	note.setAttribute( 'role', 'status' );
	for ( const button of [ check, undo ] ) {
		button.type = 'button';
		button.className = 'wpe-ui-button wpe-ui-button--secondary';
	}
	check.textContent = 'Check & fix';
	undo.textContent = 'Undo fix';
	parent.append( check, undo, note );
	let version = 0;
	const reset = () => {
		version++;
		check.hidden = !checks.has( language.value );
		check.disabled = false;
		undo.hidden = true;
		undo.onclick = null;
		note.textContent = '';
	};
	check.onclick = async () => {
		const request = ++version;
		const original = read();
		const mode = language.value;
		const unchanged = () => request === version && mode === language.value && read() === original;
		check.disabled = true;
		note.textContent = 'Checking code…';
		try {
			const inspect = checks.get( mode );
			if ( !inspect ) { note.textContent = 'No checker configured.'; return; }
			const { proposal, message: result } = await inspect( original );
			if ( !unchanged() ) { if ( version === request ) note.textContent = 'Code changed. Check again.'; return; }
			note.textContent = result;
			if ( !proposal || proposal === original ) return;
			const before = original.split( '\n' );
			const after = proposal.split( '\n' );
			const edits = Array.from( { length: Math.max( before.length, after.length ) }, ( _, i ) => i )
				.filter( i => before[ i ] !== after[ i ] )
				.map( i => 'Line ' + ( i + 1 ) + ': ' + ( before[ i ] ?? '' ) + ' → ' + ( after[ i ] ?? '' ) );
			const message = edits.join( '\n' );
			if ( message.length > 4096 ) { note.textContent = 'Too many changes to preview. Review the code manually.'; return; }
			const apply = await confirmDialog( { title: 'Apply suggested corrections?', message, confirmLabel: 'Apply fixes' } );
			if ( !apply || !unchanged() ) {
				if ( request === version ) note.textContent = apply ? 'Code changed. Check again.' : 'No changes applied.';
				return;
			}
			write( proposal );
			note.textContent = 'Changes applied in the editor. Review before saving.';
			undo.hidden = false;
			undo.onclick = () => {
				if ( read() !== proposal ) { note.textContent = 'Code changed. Use the editor undo command instead.'; return; }
				write( original );
				reset();
			};
		} catch ( error ) {
			if ( version === request ) note.textContent = error instanceof Error && error.message ? error.message : 'Check unavailable.';
		} finally { if ( request === version ) check.disabled = false; }
	};
	return reset;
}
