export type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
export type Value = string | string[] | boolean | number;
type Control = {
	read: ( field: Field ) => Value;
	write: ( field: Field, value: Value ) => void;
};

const scalar: Control = {
	read: field => field.value,
	write: ( field, value ) => { field.value = String( value ); },
};
const controls = new Map<string, Control>();
for ( const name of [ 'text', 'textarea', 'select', 'date', 'time', 'code', 'email', 'url', 'color' ] ) {
	controls.set( name, scalar );
}
controls.set( 'number', {
	...scalar,
	read: field => field instanceof HTMLInputElement && field.value !== '' ? field.valueAsNumber : field.value,
} );
controls.set( 'checkbox', {
	read: field => field instanceof HTMLInputElement && field.checked,
	write: ( field, value ) => {
		if ( field instanceof HTMLInputElement ) field.checked = value === true;
	},
} );
controls.set( 'multiple', {
	read: field => field instanceof HTMLSelectElement ? Array.from( field.selectedOptions, option => option.value ) : [],
	write: ( field, value ) => {
		if ( field instanceof HTMLSelectElement ) {
			for ( const option of field.options ) option.selected = Array.isArray( value ) && value.includes( option.value );
		}
	},
} );

/** Only trusted scripts supply adapters. JSON may reference an ID but cannot supply callbacks. */
export function registerBuilderControl( id: string, control: Control ): boolean {
	if ( typeof id !== 'string' || !/^[a-z][a-z0-9-]{0,30}:[a-z][a-z0-9-]{0,40}$/.test( id )
		|| controls.has( id ) || typeof control?.read !== 'function' || typeof control.write !== 'function' ) return false;
	controls.set( id, { read: control.read, write: control.write } );
	return true;
}

export function builderControl( field: Field ): Control {
	const native = field instanceof HTMLSelectElement ? ( field.multiple ? 'multiple' : 'select' ) : field.type;
	const control = controls.get( field.dataset.wpeControl ?? ( controls.has( native ) ? native : 'text' ) );
	if ( !control ) throw new Error( 'Unknown builder control.' );
	return control;
}

type Permission = 'create' | 'edit';
export function builderAllows( permissions: unknown, action: Permission ): boolean {
	if ( permissions === undefined ) return true;
	return !!permissions && typeof permissions === 'object' && !Array.isArray( permissions )
		&& Object.prototype.hasOwnProperty.call( permissions, action )
		&& ( permissions as Record<string, unknown> )[ action ] === true;
}
