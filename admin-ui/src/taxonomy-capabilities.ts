type RecordValue = Record< string, unknown >;

const CAPABILITY_STATE_ID = 'wpessential-taxonomy-capability-policy-state';

const CAPABILITY_FIELDS = [
	{
		key: 'manage_terms',
		id: 'wpessential-taxonomy-capability-manage-terms',
		label: 'Manage terms capability',
		default: 'manage_categories',
		help: 'Choose the built-in WordPress capability or enter a custom capability.',
	},
	{
		key: 'edit_terms',
		id: 'wpessential-taxonomy-capability-edit-terms',
		label: 'Edit terms capability',
		default: 'manage_categories',
		help: 'Choose the built-in WordPress capability or enter a custom capability.',
	},
	{
		key: 'delete_terms',
		id: 'wpessential-taxonomy-capability-delete-terms',
		label: 'Delete terms capability',
		default: 'manage_categories',
		help: 'Choose the built-in WordPress capability or enter a custom capability.',
	},
	{
		key: 'assign_terms',
		id: 'wpessential-taxonomy-capability-assign-terms',
		label: 'Assign terms capability',
		default: 'edit_posts',
		help: 'Choose the built-in WordPress capability or enter a custom capability.',
	},
] as const;

function assignmentGroups(): HTMLElement[] {
	return Array.from( document.querySelectorAll<HTMLElement>( '[data-wpe-cpt-assignments]' ) );
}

function appendAssignment( group: HTMLElement, subjectValue = '', selected: string[] = [] ): void {
	const template = group.querySelector<HTMLTemplateElement>( 'template' );
	const list = group.querySelector( '[data-wpe-cpt-assignment-list]' );
	const source = template?.content.firstElementChild;
	if ( ! source || ! list ) return;
	const row = source.cloneNode( true ) as HTMLElement;
	const subject = row.querySelector<HTMLSelectElement>( '[data-wpe-cpt-assignment-subject]' );
	const caps = row.querySelector<HTMLSelectElement>( '[data-wpe-cpt-assignment-capabilities]' );
	if ( ! subject || ! caps ) return;
	if ( subjectValue && ! Array.from( subject.options ).some( option => option.value === subjectValue ) ) subject.add( new Option( subjectValue, subjectValue ) );
	subject.value = subjectValue;
	for ( const option of caps.options ) option.selected = selected.includes( option.value );
	row.querySelector( '[data-wpe-cpt-assignment-remove]' )?.addEventListener( 'click', () => row.remove() );
	list.append( row );
}

export function collectTaxonomyCapabilityAssignments(): RecordValue | undefined {
	const result: RecordValue = {};
	for ( const group of assignmentGroups() ) for ( const row of group.querySelectorAll<HTMLElement>( '[data-wpe-cpt-assignment-list] > div' ) ) {
		const principal = row.querySelector<HTMLSelectElement>( '[data-wpe-cpt-assignment-subject]' )?.value ?? '';
		const roles = group.dataset.wpeCptAssignments === 'roles';
		const caps = row.querySelector<HTMLSelectElement>( '[data-wpe-cpt-assignment-capabilities]' );
		if ( !principal || !caps ) continue;
		for ( const option of caps.selectedOptions ) {
			const rule = ( result[ option.value ] as RecordValue | undefined ) ?? { roles: [], users: [] };
			const list = rule[ roles ? 'roles' : 'users' ] as unknown[];
			list.push( roles ? principal : Number( principal ) );
			result[ option.value ] = rule;
		}
	}
	return Object.keys( result ).length ? result : undefined;
}

export function setTaxonomyCapabilityAssignments( stored: unknown ): void {
	const assignments = isRecord( stored ) ? stored : {};
	for ( const group of assignmentGroups() ) {
		group.querySelector( '[data-wpe-cpt-assignment-list]' )?.replaceChildren();
		const bySubject = new Map<string,string[]>();
		for ( const [ cap, ruleValue ] of Object.entries( assignments ) ) {
			if ( ! isRecord( ruleValue ) ) continue;
			const values = group.dataset.wpeCptAssignments === 'roles' ? ruleValue.roles : ruleValue.users;
			if ( ! Array.isArray( values ) ) continue;
			for ( const value of values ) bySubject.set( String( value ), [ ...( bySubject.get( String( value ) ) ?? [] ), cap ] );
		}
		if ( bySubject.size ) for ( const [ subject, caps ] of bySubject ) appendAssignment( group, subject, caps );
		else appendAssignment( group );
	}
}

export function resetTaxonomyCapabilityAssignments(): void {
	for ( const group of assignmentGroups() ) {
		group.querySelector( '[data-wpe-cpt-assignment-list]' )?.replaceChildren();
		appendAssignment( group );
	}
}

export function bindTaxonomyCapabilityAssignments(): void {
	for ( const group of assignmentGroups() ) {
		group.querySelector( '[data-wpe-cpt-assignment-add]' )?.addEventListener( 'click', () => appendAssignment( group ) );
		if ( ! group.querySelector( '[data-wpe-cpt-assignment-list] > div' ) ) appendAssignment( group );
	}
}

function isRecord( value: unknown ): value is RecordValue {
	return (
		typeof value === 'object' && value !== null && ! Array.isArray( value )
	);
}

function textInput( id: string ): HTMLInputElement | null {
	const element = document.getElementById( id );
	return element instanceof HTMLInputElement ? element : null;
}

function selectInput( id: string ): HTMLSelectElement | null {
	const element = document.getElementById( id );
	return element instanceof HTMLSelectElement ? element : null;
}

function capabilityValue( field: ( typeof CAPABILITY_FIELDS )[number] ): string {
	const select = selectInput( field.id );
	if ( ! select ) return '';
	return select.value === 'custom' ? textInput( field.id + '-custom' )?.value.trim() ?? '' : select.value === '' ? '' : select.value;
}

function customCapability( field: ( typeof CAPABILITY_FIELDS )[number] ): HTMLInputElement | null {
	return textInput( field.id + '-custom' );
}

function syncCustomCapability( field: ( typeof CAPABILITY_FIELDS )[number] ): void {
	const select = selectInput( field.id );
	const custom = customCapability( field );
	if ( ! custom ) return;
	custom.closest( '.wpe-ui-field' )?.toggleAttribute( 'hidden', select?.value !== 'custom' );
	custom.disabled = select?.value !== 'custom';
}

function updateCapabilityState(): void {
	const state = document.getElementById( CAPABILITY_STATE_ID );
	if ( ! ( state instanceof HTMLElement ) ) {
		return;
	}

	const authored = CAPABILITY_FIELDS.filter(
		( field ) => capabilityValue( field ) !== ''
	);
	if ( authored.length === 0 ) {
		state.textContent =
			'WordPress default capability map is active. Validate to inspect the effective server-side map.';
		return;
	}

	const entryState = authored.length === 1 ? 'entry is' : 'entries are';
	state.textContent = `${ authored.length } native capability map ${ entryState } explicitly authored. Validate for effective-map and current-user lockout diagnostics.`;
}

export function collectTaxonomyCapabilities(): RecordValue | undefined {
	const capabilities: RecordValue = {};
	for ( const field of CAPABILITY_FIELDS ) {
		const value = capabilityValue( field );
		if ( value !== '' ) {
			capabilities[ field.key ] = value;
		}
	}
	return Object.keys( capabilities ).length === 0 ? undefined : capabilities;
}

export function setTaxonomyCapabilities( payload: RecordValue ): void {
	const capabilities = isRecord( payload.capabilities )
		? payload.capabilities
		: {};
	for ( const field of CAPABILITY_FIELDS ) {
		const select = selectInput( field.id );
		const custom = textInput( field.id + '-custom' );
		const value = capabilities[ field.key ];
		const stored = typeof value === 'string' ? value : '';
		if ( select ) {
			const selection = stored === '' ? '' : stored === field.default ? stored : 'custom';
			select.value = selection;
		}
		if ( custom ) custom.value = select?.value === 'custom' ? stored : '';
		syncCustomCapability( field );
	}
	updateCapabilityState();
}

export function resetTaxonomyCapabilities(): void {
	for ( const field of CAPABILITY_FIELDS ) {
		if ( selectInput( field.id ) ) selectInput( field.id )!.value = '';
		if ( textInput( field.id + '-custom' ) ) textInput( field.id + '-custom' )!.value = '';
		syncCustomCapability( field );
	}
	updateCapabilityState();
}

export function bindTaxonomyCapabilities(): void {

	for ( const field of CAPABILITY_FIELDS ) {
		const select = selectInput( field.id );
		const custom = customCapability( field );
		const sync = (): void => {
			syncCustomCapability( field );
			updateCapabilityState();
		};
		select?.addEventListener( 'change', sync );
		custom?.addEventListener( 'input', updateCapabilityState );
		sync();
	}
	updateCapabilityState();
}
