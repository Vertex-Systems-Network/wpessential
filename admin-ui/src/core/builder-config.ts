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

const editorDefaults = { showLevels: true, wizard: true, validation: true, protection: true } as const;

export const snippetWorkspace = {
	...editorDefaults, prefix: 'custom-code', basics: 'Name and describe the snippet.',
	preferences: [
		{ key: 'overview', title: 'Code overview', initial: true },
		{ key: 'suggest', title: 'Suggest while typing', initial: true },
	],
	checks: [ 'php', 'css', 'javascript', 'html', 'scss' ],
	statusLabels: { active: 'Publish', inactive: 'Save inactive', draft: 'Save draft' },
} as const;

export const registrations = {
	cpt: { ...editorDefaults, ...definitions.cpt, registration: definitions.cpt },
	taxonomy: { ...editorDefaults, ...definitions.taxonomy, registration: definitions.taxonomy },
};
