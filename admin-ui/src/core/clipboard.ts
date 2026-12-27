/** Keep the fallback inside the active modal so focus and selection are permitted. */
export async function copyText( trigger: HTMLElement, text: string ): Promise<boolean> {
	try {
		await navigator.clipboard.writeText( text );
		return true;
	} catch {
		const field = document.createElement( 'textarea' );
		field.readOnly = true;
		field.value = text;
		field.style.cssText = 'position:fixed;top:0;left:0;opacity:0;width:1px;height:1px';
		( trigger.closest( 'dialog' ) ?? document.body ).append( field );
		try {
			field.focus();
			field.select();
			return document.execCommand( 'copy' );
		} catch { return false; }
		finally { field.remove(); trigger.focus( { preventScroll: true } ); }
	}
}
