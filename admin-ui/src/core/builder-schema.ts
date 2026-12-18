/** Visibility is presentation data. Resolve only controls inside the current form. */
export type VisibilityRule =
	| { field: string; values: Array<string | boolean> }
	| { all: VisibilityRule[] }
	| { any: VisibilityRule[] };

function matchesVisibility( raw: string, form: HTMLElement ): boolean {
	let remaining = 128;
	const evaluate = ( input: unknown, depth: number ): boolean => {
		if ( depth > 8 || --remaining < 0 || ! input || typeof input !== 'object' || Array.isArray( input ) ) {
			throw new Error( 'Invalid visibility rule.' );
		}
		const rule = input as Record<string, unknown>;
		const keys = Object.keys( rule );
		if ( keys.length === 1 && ( keys[ 0 ] === 'all' || keys[ 0 ] === 'any' ) ) {
			const group = rule[ keys[ 0 ] ];
			if ( ! Array.isArray( group ) || ! group.length || group.length > remaining ) {
				throw new Error( 'Invalid visibility group.' );
			}
			// Validate every branch even when an earlier alternative already matched.
			const matches = group.map( ( child: unknown ) => evaluate( child, depth + 1 ) );
			return keys[ 0 ] === 'all' ? matches.every( Boolean ) : matches.some( Boolean );
		}
		const { field, values } = rule;
		if ( keys.length !== 2 || typeof field !== 'string' || ! field.trim() || ! Array.isArray( values )
			|| ! values.length || ! values.every( ( value ) => typeof value === 'string' || typeof value === 'boolean' ) ) {
			throw new Error( 'Invalid visibility condition.' );
		}
		const control = form.querySelector( '#' + CSS.escape( field ) );
		if ( control instanceof HTMLInputElement ) {
			return values.includes( control.type === 'checkbox' || control.type === 'radio' ? control.checked : control.value );
		}
		if ( control instanceof HTMLSelectElement ) {
			return control.multiple
				? Array.from( control.selectedOptions ).some( ( option ) => values.includes( option.value ) )
				: values.includes( control.value );
		}
		return control instanceof HTMLTextAreaElement && values.includes( control.value );
	};
	try {
		return evaluate( JSON.parse( raw ), 0 );
	} catch {
		return false;
	}
}

export function schemaVisible( node: HTMLElement, form: HTMLElement ): boolean {
	for ( let current: HTMLElement | null = node; current && current !== form; current = current.parentElement ) {
		const raw = current.dataset.wpeVisibility;
		if ( raw !== undefined && ! matchesVisibility( raw, form ) ) return false;
	}
	return true;
}

type EditorControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
const originalRequired = new WeakMap<EditorControl, boolean>();

function refreshRequirements( form: HTMLFormElement ): void {
	for ( const control of form.querySelectorAll<EditorControl>( 'input, select, textarea' ) ) {
		const rule = control.dataset.wpeRequiredWhen;
		const baseline = originalRequired.get( control ) ?? control.required;
		if ( rule === undefined && ! baseline && ! originalRequired.has( control ) ) continue;
		if ( rule !== undefined || control.closest( '[data-wpe-visibility]' ) || originalRequired.has( control ) ) {
			originalRequired.set( control, baseline );
			control.required = schemaVisible( control, form ) && ( baseline || ( rule !== undefined && matchesVisibility( rule, form ) ) );
		}
		const label = control.labels?.[ 0 ];
		if ( ! label ) continue;
		const mark = label.querySelector( '.wpe-ui-required-mark' );
		if ( ! control.required ) {
			mark?.remove();
		} else if ( ! mark ) {
			const indicator = document.createElement( 'span' );
			indicator.className = 'wpe-ui-required-mark';
			indicator.setAttribute( 'aria-hidden', 'true' );
			label.append( indicator );
		}
	}
}

const bindings = new WeakMap<HTMLFormElement, () => void>();

export function bindSchemaVisibility( form: HTMLFormElement ): void {
	const existing = bindings.get( form );
	if ( existing ) {
		existing();
		return;
	}
	const refresh = (): void => {
		for ( const node of form.querySelectorAll<HTMLElement>( '[data-wpe-visibility]' ) ) {
			const target = node.matches( 'input, select, textarea' ) ? node.closest<HTMLElement>( '.wpe-ui-field, .wpe-ui-check' ) ?? node : node;
			target.hidden = ! schemaVisible( node, form );
		}
		refreshRequirements( form );
	};
	bindings.set( form, refresh );
	form.addEventListener( 'input', refresh );
	form.addEventListener( 'change', refresh );
	form.addEventListener( 'reset', () => window.setTimeout( refresh ) );
	refresh();
}
