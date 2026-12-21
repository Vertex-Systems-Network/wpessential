const basics = 'Choose the plural and singular names, the permanent WordPress key, and a description for this content type.';

const definitions = {
	cpt: {
		prefix: 'cpt', subject: 'post type', basics, bootstrapId: 'wpessential-admin-bootstrap',
		save: 'Save custom post type', create: 'Activate Custom Post Type',
		itemsLabel: 'Post Types', related: 'taxonomies', relatedLabel: 'Taxonomies', filterLabel: 'Taxonomies',
		count: 'posts', countLabel: 'Posts', keepControlsEnabled: false, keyField: 'post_type_key',
		empty: 'No custom post types have been created yet.',
	},
	taxonomy: {
		prefix: 'taxonomy', subject: 'taxonomy', basics, bootstrapId: 'wpessential-taxonomy-bootstrap',
		save: 'Save taxonomy', create: 'Activate Taxonomy',
		itemsLabel: 'Taxonomies', related: 'types', relatedLabel: 'Post Types', filterLabel: 'Post types',
		count: 'terms', countLabel: 'Terms', keepControlsEnabled: true, keyField: 'taxonomy_key',
		empty: 'No taxonomies have been created yet.',
		beforeReset: ( form: HTMLFormElement ) => form.closest( '[data-wpessential-surface="taxonomies"]' )?.setAttribute( 'data-wpessential-taxonomy-dirty', 'false' ),
	},
} as const;

export const snippetWorkspace = { prefix: 'custom-code', showLevels: true, basics: 'Name and describe the snippet.' } as const;

export const registrations = {
	cpt: { ...definitions.cpt, registration: definitions.cpt },
	taxonomy: { ...definitions.taxonomy, registration: definitions.taxonomy },
};
