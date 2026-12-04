type SchemaField = {
	label: string;
	type: 'boolean' | 'integer' | 'string' | 'enum';
	required: boolean;
	min?: number;
	max?: number;
	max_length?: number;
	options?: string[];
};

export type SupportArgumentSchema = {
	id: string;
	feature: string;
	label: string;
	description: string;
	fields: Record< string, SchemaField >;
};

type SupportArguments = Record< string, { provider_id: string; values: Record< string, unknown > } >;

function isRecord( value: unknown ): value is Record< string, unknown > {
	return typeof value === 'object' && value !== null && ! Array.isArray( value );
}

function supportInput( feature: string ): HTMLInputElement | null {
	return document.querySelector< HTMLInputElement >(
		`[data-wpessential-cpt-support="${ feature }"]`
	);
}

function valueControl( schemaId: string, key: string ): HTMLInputElement | HTMLSelectElement | null {
	return document.querySelector< HTMLInputElement | HTMLSelectElement >(
		`[data-wpe-cpt-support-schema-value="${ schemaId }:${ key }"]`
	);
}

function readField( control: HTMLInputElement | HTMLSelectElement, type: SchemaField['type'] ): unknown {
	if ( type === 'boolean' ) {
		return control.value === '' ? undefined : control.value === 'true';
	}
	const value = control.value.trim();
	if ( value === '' ) {
		return undefined;
	}
	return type === 'integer' ? Number( value ) : value;
}

export function renderSupportArgumentSchemas( schemas: SupportArgumentSchema[] ): void {
	const root = document.getElementById( 'wpessential-cpt-support-argument-schemas' );
	if ( ! root || schemas.length === 0 ) {
		return;
	}
	const heading = document.createElement( 'h4' );
	heading.className = 'wpe-ui-builder__section';
	heading.textContent = 'Feature arguments';
	root.append( heading );
	const intro = document.createElement( 'p' );
	intro.className = 'wpe-ui-muted';
	intro.textContent = 'Optional typed settings supplied by trusted integrations. Enabling a schema also enables its editor feature.';
	root.append( intro );
	for ( const schema of schemas ) {
		const fieldset = document.createElement( 'fieldset' );
		fieldset.className = 'wpessential-cpt-support-argument-schema';
		fieldset.dataset.wpeCptSupportSchema = schema.id;
		fieldset.dataset.feature = schema.feature;
		const legend = document.createElement( 'legend' );
		legend.textContent = schema.label;
		fieldset.append( legend );
		if ( schema.description ) {
			const description = document.createElement( 'p' );
			description.className = 'wpe-ui-muted';
			description.textContent = schema.description;
			fieldset.append( description );
		}
		const enableLabel = document.createElement( 'label' );
		const enable = document.createElement( 'input' );
		enable.type = 'checkbox';
		enable.dataset.wpeCptSupportSchemaEnabled = schema.id;
		enable.addEventListener( 'change', () => {
			if ( enable.checked ) {
				const support = supportInput( schema.feature );
				if ( support ) support.checked = true;
			}
		} );
		enableLabel.append( enable, document.createTextNode( ` Configure ${ schema.feature } arguments` ) );
		fieldset.append( enableLabel );
		for ( const [ key, field ] of Object.entries( schema.fields ) ) {
			const label = document.createElement( 'label' );
			label.className = 'wpe-ui-field';
			label.append( document.createTextNode( field.label ) );
			let control: HTMLInputElement | HTMLSelectElement;
			if ( field.type === 'boolean' || field.type === 'enum' ) {
				const select = document.createElement( 'select' );
				const empty = document.createElement( 'option' );
				empty.value = '';
				empty.textContent = field.required ? 'Choose an option' : 'Default';
				select.append( empty );
				const options = field.type === 'boolean' ? [ 'true', 'false' ] : field.options ?? [];
				for ( const optionValue of options ) {
					const option = document.createElement( 'option' );
					option.value = optionValue;
					option.textContent = field.type === 'boolean' ? ( optionValue === 'true' ? 'Yes' : 'No' ) : optionValue;
					select.append( option );
				}
				control = select;
			} else {
				const input = document.createElement( 'input' );
				input.type = field.type === 'integer' ? 'number' : 'text';
				if ( field.type === 'integer' ) {
					if ( field.min !== undefined ) input.min = String( field.min );
					if ( field.max !== undefined ) input.max = String( field.max );
					input.step = '1';
				} else if ( field.max_length !== undefined ) {
					input.maxLength = field.max_length;
				}
				control = input;
			}
			control.dataset.wpeCptSupportSchemaValue = `${ schema.id }:${ key }`;
			control.required = field.required;
			label.append( control );
			const help = document.createElement( 'span' );
			help.className = 'wpe-ui-field__help';
			help.id = `wpe-cpt-support-${ schema.id.replaceAll( '.', '-' ) }-${ key }-help`;
		help.textContent = field.required ? 'Required value from the registered schema.' : 'Optional; leave at Default to omit this argument.';
			control.setAttribute( 'aria-describedby', help.id );
			label.append( help );
			fieldset.append( label );
		}
		root.append( fieldset );
	}
	root.hidden = false;
	for ( const support of Array.from( document.querySelectorAll<HTMLInputElement>( '[data-wpessential-cpt-support]' ) ) ) {
		support.addEventListener( 'change', () => {
			if ( ! support.checked ) {
				for ( const schema of schemas.filter( ( item ) => item.feature === support.dataset.wpessentialCptSupport ) ) {
					const enabled = document.querySelector<HTMLInputElement>( `[data-wpe-cpt-support-schema-enabled="${ schema.id }"]` );
					if ( enabled ) enabled.checked = false;
				}
			}
		} );
	}
}

export function fillSupportArguments( value: unknown, schemas: SupportArgumentSchema[] ): void {
	if ( ! isRecord( value ) ) return;
	for ( const schema of schemas ) {
		const entry = value[ schema.feature ];
		if ( ! isRecord( entry ) || entry.provider_id !== schema.id || ! isRecord( entry.values ) ) continue;
		const enabled = document.querySelector<HTMLInputElement>( `[data-wpe-cpt-support-schema-enabled="${ schema.id }"]` );
		if ( enabled ) enabled.checked = true;
		const support = supportInput( schema.feature );
		if ( support ) support.checked = true;
		for ( const [ key, field ] of Object.entries( schema.fields ) ) {
			const control = valueControl( schema.id, key );
			const saved = entry.values[ key ];
			if ( ! control || saved === undefined ) continue;
			control.value = field.type === 'boolean' ? ( saved === true ? 'true' : saved === false ? 'false' : '' ) : String( saved );
		}
	}
}

export function collectSupportArguments( previous: unknown, schemas: SupportArgumentSchema[] ): SupportArguments | undefined {
	const output: SupportArguments = {};
	if ( isRecord( previous ) ) {
		for ( const [ feature, entry ] of Object.entries( previous ) ) {
			if ( isRecord( entry ) && typeof entry.provider_id === 'string' && isRecord( entry.values ) ) {
				output[ feature ] = { provider_id: entry.provider_id, values: { ...entry.values } };
			}
		}
	}
	for ( const schema of schemas ) {
		const enabled = document.querySelector<HTMLInputElement>( `[data-wpe-cpt-support-schema-enabled="${ schema.id }"]` )?.checked ?? false;
		const current = output[ schema.feature ];
		if ( ! enabled ) {
			if ( current?.provider_id === schema.id ) delete output[ schema.feature ];
			continue;
		}
		const values: Record< string, unknown > = {};
		for ( const [ key, field ] of Object.entries( schema.fields ) ) {
			const control = valueControl( schema.id, key );
			if ( control ) {
				const value = readField( control, field.type );
				if ( value !== undefined ) values[ key ] = value;
			}
		}
		output[ schema.feature ] = { provider_id: schema.id, values };
	}
	return Object.keys( output ).length ? output : undefined;
}
