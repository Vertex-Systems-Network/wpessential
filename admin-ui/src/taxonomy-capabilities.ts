type RecordValue = Record< string, unknown >;

const CAPABILITY_STATE_ID = 'wpessential-taxonomy-capability-policy-state';

const CAPABILITY_FIELDS = [
	{
		key: 'manage_terms',
		id: 'wpessential-taxonomy-capability-manage-terms',
		label: 'Manage terms capability',
		placeholder: 'manage_categories',
		help: 'Leave blank for the WordPress default. This names the capability required to manage taxonomy terms; role grants remain owned by Roles & Capabilities.',
	},
	{
		key: 'edit_terms',
		id: 'wpessential-taxonomy-capability-edit-terms',
		label: 'Edit terms capability',
		placeholder: 'manage_categories',
		help: 'Leave blank for the WordPress default. This names the capability checked when editing terms; it does not grant that capability to any role.',
	},
	{
		key: 'delete_terms',
		id: 'wpessential-taxonomy-capability-delete-terms',
		label: 'Delete terms capability',
		placeholder: 'manage_categories',
		help: 'Leave blank for the WordPress default. This names the capability checked when deleting terms; destructive term operations are not performed here.',
	},
	{
		key: 'assign_terms',
		id: 'wpessential-taxonomy-capability-assign-terms',
		label: 'Assign terms capability',
		placeholder: 'edit_posts',
		help: 'Leave blank for the WordPress default. This names the capability checked when assigning terms to objects; role grants remain external to Taxonomy.',
	},
] as const;

function isRecord( value: unknown ): value is RecordValue {
	return (
		typeof value === 'object' && value !== null && ! Array.isArray( value )
	);
}

function textInput( id: string ): HTMLInputElement | null {
	const element = document.getElementById( id );
	return element instanceof HTMLInputElement ? element : null;
}

function updateCapabilityState(): void {
	const state = document.getElementById( CAPABILITY_STATE_ID );
	if ( ! ( state instanceof HTMLElement ) ) {
		return;
	}

	const authored = CAPABILITY_FIELDS.filter(
		( field ) => ( textInput( field.id )?.value.trim() ?? '' ) !== ''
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
		const value = textInput( field.id )?.value.trim() ?? '';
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
		const input = textInput( field.id );
		if ( input ) {
			const value = capabilities[ field.key ];
			input.value = typeof value === 'string' ? value : '';
		}
	}
	updateCapabilityState();
}

export function resetTaxonomyCapabilities(): void {
	for ( const field of CAPABILITY_FIELDS ) {
		const input = textInput( field.id );
		if ( input ) {
			input.value = '';
		}
	}
	updateCapabilityState();
}

export function bindTaxonomyCapabilities(): void {

	for ( const field of CAPABILITY_FIELDS ) {
		textInput( field.id )?.addEventListener(
			'input',
			updateCapabilityState
		);
	}
	updateCapabilityState();
}
