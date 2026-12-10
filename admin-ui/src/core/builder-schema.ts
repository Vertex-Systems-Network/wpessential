// Declarative visibility is evaluated identically for every configured option and section.
export function schemaVisible( node: HTMLElement, form: HTMLElement ): boolean {
	for ( let current: HTMLElement | null = node; current && current !== form; current = current.parentElement ) {
		const raw = current.dataset.wpeVisibility;
		if ( ! raw ) continue;
		try {
			const rule: unknown = JSON.parse( raw );
			if ( ! rule || typeof rule !== 'object' ) return false;
			const condition = rule as { field?: unknown; values?: unknown };
			if ( typeof condition.field !== 'string' || ! Array.isArray( condition.values ) ) return false;
			const control = form.querySelector( '#' + CSS.escape( condition.field ) );
			const value = control instanceof HTMLInputElement && ( control.type === 'checkbox' || control.type === 'radio' ) ? control.checked : control instanceof HTMLInputElement || control instanceof HTMLSelectElement ? control.value : undefined;
			if ( ! condition.values.includes( value ) ) return false;
		} catch { return false; }
	}
	return true;
}

export function bindSchemaVisibility( form: HTMLFormElement ): void {
	const refresh = (): void => {
		for ( const node of form.querySelectorAll<HTMLElement>( '[data-wpe-visibility]' ) ) {
			const target = node.matches( 'input, select, textarea' ) ? node.closest<HTMLElement>( '.wpe-ui-field, .wpe-ui-check' ) ?? node : node;
			target.hidden = ! schemaVisible( node, form );
		}
	};
	form.addEventListener( 'input', refresh );
	form.addEventListener( 'change', refresh );
	form.addEventListener( 'reset', () => window.setTimeout( refresh ) );
	refresh();
}
