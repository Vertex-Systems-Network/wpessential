type RecordValue = Record< string, unknown >;

type RouteBootstrap = {
	type: string;
	nonce: string;
};
type MainBootstrap = {
	ajaxUrl: string;
	ajaxAction: string;
};
type PreviewIssue = {
	id: string;
	severity: string;
	field: string;
	message: string;
};
type PreviewReport = {
	valid: boolean;
	payload: RecordValue;
	rejected_fields: string[];
	unsupported_fields: string[];
	issues: PreviewIssue[];
};

const SECTION_ID = 'wpessential-taxonomy-cptui-preview';
const SOURCE_ID = 'wpessential-taxonomy-cptui-source';
const PREVIEW_ID = 'wpessential-taxonomy-cptui-preview-button';
const APPLY_ID = 'wpessential-taxonomy-cptui-apply-button';
const STATUS_ID = 'wpessential-taxonomy-cptui-preview-status';
const PAYLOAD_ID = 'wpessential-taxonomy-cptui-preview-payload';
const ISSUES_ID = 'wpessential-taxonomy-cptui-preview-issues';

let lastReport: PreviewReport | null = null;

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

function parseScript( id: string ): RecordValue | null {
	const script = document.getElementById( id );
	if ( ! ( script instanceof HTMLScriptElement ) ) {
		return null;
	}
	try {
		const value: unknown = JSON.parse( script.textContent ?? '{}' );
		return isRecord( value ) ? value : null;
	} catch {
		return null;
	}
}

function mainBootstrap(): MainBootstrap | null {
	const value = parseScript( 'wpessential-taxonomy-bootstrap' );
	if (
		! value ||
		typeof value.ajaxUrl !== 'string' ||
		typeof value.ajaxAction !== 'string'
	) {
		return null;
	}
	return { ajaxUrl: value.ajaxUrl, ajaxAction: value.ajaxAction };
}

function routeBootstrap(): RouteBootstrap | null {
	const value = parseScript(
		'wpessential-taxonomy-import-preview-bootstrap'
	);
	if (
		! value ||
		typeof value.type !== 'string' ||
		typeof value.nonce !== 'string'
	) {
		return null;
	}
	return { type: value.type, nonce: value.nonce };
}

function stringList( value: unknown ): string[] | null {
	if ( ! Array.isArray( value ) ) {
		return null;
	}
	if ( ! value.every( ( item ) => typeof item === 'string' ) ) {
		return null;
	}
	return value as string[];
}

function parseReport( value: unknown ): PreviewReport | null {
	if (
		! isRecord( value ) ||
		typeof value.valid !== 'boolean' ||
		! isRecord( value.payload ) ||
		! Array.isArray( value.issues )
	) {
		return null;
	}
	const rejectedFields = stringList( value.rejected_fields );
	const unsupportedFields = stringList( value.unsupported_fields );
	if ( rejectedFields === null || unsupportedFields === null ) {
		return null;
	}

	const issues: PreviewIssue[] = [];
	for ( const issue of value.issues ) {
		if (
			! isRecord( issue ) ||
			typeof issue.id !== 'string' ||
			typeof issue.severity !== 'string' ||
			typeof issue.field !== 'string' ||
			typeof issue.message !== 'string'
		) {
			return null;
		}
		issues.push( {
			id: issue.id,
			severity: issue.severity,
			field: issue.field,
			message: issue.message,
		} );
	}

	return {
		valid: value.valid,
		payload: value.payload,
		rejected_fields: rejectedFields,
		unsupported_fields: unsupportedFields,
		issues,
	};
}

async function requestPreview(
	source: RecordValue,
	definitionId: string
): Promise< PreviewReport > {
	const main = mainBootstrap();
	const route = routeBootstrap();
	if ( ! main || ! route ) {
		throw new Error( 'CPT UI import preview is unavailable on this page.' );
	}

	const request: RecordValue = { source };
	if ( definitionId !== '' ) {
		request.id = definitionId;
	}
	const body = new URLSearchParams();
	body.set( 'action', main.ajaxAction );
	body.set( 'type', route.type );
	body.set( 'nonce', route.nonce );
	body.set( 'payload_json', JSON.stringify( request ) );
	const response = await fetch( main.ajaxUrl, {
		method: 'POST',
		credentials: 'same-origin',
		headers: {
			'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
		},
		body: body.toString(),
	} );
	const envelope: unknown = await response.json();
	if (
		! isRecord( envelope ) ||
		envelope.success !== true ||
		! isRecord( envelope.data )
	) {
		let message = 'CPT UI import preview failed.';
		if (
			isRecord( envelope ) &&
			isRecord( envelope.error ) &&
			typeof envelope.error.message === 'string'
		) {
			message = envelope.error.message;
		}
		throw new Error( message );
	}

	const report = parseReport( envelope.data );
	if ( ! report ) {
		throw new Error(
			'CPT UI import preview returned an invalid response.'
		);
	}
	return report;
}

function renderReport( report: PreviewReport ): void {
	lastReport = report;
	const status = document.getElementById( STATUS_ID );
	const payload = document.getElementById( PAYLOAD_ID );
	const issues = document.getElementById( ISSUES_ID );
	const apply = document.getElementById( APPLY_ID );

	if ( status ) {
		if ( report.valid ) {
			status.textContent =
				'Preview passed canonical Taxonomy validation. Nothing has been saved.';
		} else {
			status.textContent =
				'Preview is blocked. Resolve rejected or invalid source fields before applying.';
		}
	}
	if (…57061 tokens truncated…
						[],
						__( 'Default removes the authored sort key. This does not create a persistent term-ordering engine.', 'wpessential' )
					),
					BuilderEditorSchema::select(
						'wpessential-taxonomy-args-orderby',
						__( 'Object-term order by', 'wpessential' ),
						[
							''            => __( 'Default', 'wpessential' ),
							'name'        => __( 'Name', 'wpessential' ),
							'slug'        => __( 'Slug', 'wpessential' ),
							'term_group'  => __( 'Term group', 'wpessential' ),
							'term_id'     => __( 'Term ID', 'wpessential' ),
							'id'          => __( 'ID', 'wpessential' ),
							'description' => __( 'Description', 'wpessential' ),
							'parent'      => __( 'Parent', 'wpessential' ),
							'term_order'  => __( 'Term order', 'wpessential' ),
							'count'       => __( 'Count', 'wpessential' ),
							'include'     => __( 'Include order', 'wpessential' ),
							'none'        => __( 'None', 'wpessential' ),
						],
						'',
						[],
						__( 'Optional allowlisted wp_get_object_terms() ordering field.', 'wpessential' )
					),
					BuilderEditorSchema::select(
						'wpessential-taxonomy-args-order',
						__( 'Object-term order direction', 'wpessential' ),
						[
							''     => __( 'Default', 'wpessential' ),
							'ASC'  => __( 'Ascending', 'wpessential' ),
							'DESC' => __( 'Descending', 'wpessential' ),
						],
						'',
						[],
						__( 'Optional direction used only with the bounded object-term argument map.', 'wpessential' )
					),
					BuilderEditorSchema::select(
						'wpessential-taxonomy-args-fields',
						__( 'Object-term fields mode', 'wpessential' ),
						[
							''                   => __( 'Default', 'wpessential' ),
							'all'                => __( 'All term objects', 'wpessential' ),
							'all_with_object_id' => __( 'All with object ID', 'wpessential' ),
							'ids'                => __( 'Term IDs', 'wpessential' ),
							'tt_ids'             => __( 'Term taxonomy IDs', 'wpessential' ),
							'names'              => __( 'Names', 'wpessential' ),
							'slugs'              => __( 'Slugs', 'wpessential' ),
						],
						'',
						[],
						__( 'Optional allowlisted result shape for wp_get_object_terms().', 'wpessential' )
					),
				],
			],
			[
				'id'     => 'wpessential-taxonomy-capability-policy',
				'title'  => __( 'Taxonomy capability map', 'wpessential' ),
				'tier'   => 'expert',
				'fields' => [
					BuilderEditorSchema::input(
						'wpessential-taxonomy-capability-manage-terms',
						__( 'Manage terms capability', 'wpessential' ),
						[
							'placeholder'  => 'manage_categories',
							'maxlength'    => 64,
							'autocomplete' => 'off',
						],
						__( 'Leave blank for the WordPress default. This names the capability required to manage taxonomy terms; role grants remain owned by Roles & Capabilities.', 'wpessential' )
					),
					BuilderEditorSchema::input(
						'wpessential-taxonomy-capability-edit-terms',
						__( 'Edit terms capability', 'wpessential' ),
						[
							'placeholder'  => 'manage_categories',
							'maxlength'    => 64,
							'autocomplete' => 'off',
						],
						__( 'Leave blank for the WordPress default. This names the capability checked when editing terms; it does not grant that capability to any role.', 'wpessential' )
					),
					BuilderEditorSchema::input(
						'wpessential-taxonomy-capability-delete-terms',
						__( 'Delete terms capability', 'wpessential' ),
						[
							'placeholder'  => 'manage_categories',
							'maxlength'    => 64,
							'autocomplete' => 'off',
						],
						__( 'Leave blank for the WordPress default. This names the capability checked when deleting terms; destructive term operations are not performed here.', 'wpessential' )
					),
					BuilderEditorSchema::input(
						'wpessential-taxonomy-capability-assign-terms',
						__( 'Assign terms capability', 'wpessential' ),
						[
							'placeholder'  => 'edit_posts',
							'maxlength'    => 64,
							'autocomplete' => 'off',
						],
						__( 'Leave blank for the WordPress default. This names the capability checked when assigning terms to objects; role grants remain external to Taxonomy.', 'wpessential' )
					),
					[
						'type'       => 'message',
						'attributes' => [
							'id'   => 'wpessential-taxonomy-capability-policy-state',
							'role' => 'status',
						],
					],
				],
			],
		];
	}
	private static function labelFields(): array {
		$labels = [
			'name'                       => __( 'Plural name', 'wpessential' ),
			'singular_name'              => __( 'Singular name', 'wpessential' ),
			'menu_name'                  => __( 'Menu name', 'wpessential' ),
			'search_items'               => __( 'Search items', 'wpessential' ),
			'popular_items'              => __( 'Popular items', 'wpessential' ),
			'all_items'                  => __( 'All items', 'wpessential' ),
			'parent_item'                => __( 'Parent item', 'wpessential' ),
			'parent_item_colon'          => __( 'Parent item with colon', 'wpessential' ),
			'name_field_description'     => __( 'Name field description', 'wpessential' ),
			'slug_field_description'     => __( 'Slug field description', 'wpessential' ),
			'parent_field_description'   => __( 'Parent field description', 'wpessential' ),
			'desc_field_description'     => __( 'Description field description', 'wpessential' ),
			'edit_item'                  => __( 'Edit item', 'wpessential' ),
			'view_item'                  => __( 'View item', 'wpessential' ),
			'update_item'                => __( 'Update item', 'wpessential' ),
			'add_new_item'               => __( 'Add new item', 'wpessential' ),
			'new_item_name'              => __( 'New item name', 'wpessential' ),
			'template_name'              => __( 'Template name', 'wpessential' ),
			'separate_items_with_commas' => __( 'Separate items with commas', 'wpessential' ),
			'add_or_remove_items'        => __( 'Add or remove items', 'wpessential' ),
			'choose_from_most_used'      => __( 'Choose from most used', 'wpessential' ),
			'not_found'                  => __( 'Not found', 'wpessential' ),
			'no_terms'                   => __( 'No terms', 'wpessential' ),
			'filter_by_item'             => __( 'Filter by item', 'wpessential' ),
			'items_list_navigation'      => __( 'Items list navigation', 'wpessential' ),
			'items_list'                 => __( 'Items list', 'wpessential' ),
			'most_used'                  => __( 'Most used', 'wpessential' ),
			'back_to_items'              => __( 'Back to items', 'wpessential' ),
			'item_link'                  => __( 'Item link', 'wpessential' ),
			'item_link_description'      => __( 'Item link description', 'wpessential' ),
		];

		$ordered = [];
		foreach ( TaxonomyLabelPolicy::overrideKeys() as $key ) {
			$ordered[ $key ] = $labels[ $key ] ?? ucwords( str_replace( '_', ' ', $key ) );
		}
		return $ordered;
	}
}
