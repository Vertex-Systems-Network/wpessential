import { listingOptions } from './listing-schema';
import { BULK_ACTIONS, LIFECYCLE_VIEWS, lifecycleActionApplies, type LifecycleAction } from './lifecycle';
import type { TableOptions } from './table';

export function builderListing( surface: 'cpt' | 'taxonomy', lifecycle: ( action: LifecycleAction, ids: string[] ) => Promise<void> ): TableOptions {
	const taxonomy = surface === 'taxonomy';
	const related = taxonomy ? 'types' : 'taxonomies';
	const count = taxonomy ? 'terms' : 'posts';
	const prefix = 'wpessential-' + surface;
	return {
		...listingOptions( {
			schemaVersion: 1, id: surface, type: 'listing', perPage: 20,
			itemsLabel: taxonomy ? 'Taxonomies' : 'Post Types',
			columns: [
				{ key: 'name', label: 'Name', visible: true, required: true, sort: 'text' },
				{ key: 'description', label: 'Description', visible: true },
				{ key: 'key', label: 'Key', visible: false, sort: 'text' },
				{ key: related, label: taxonomy ? 'Post Types' : 'Taxonomies', visible: true },
				{ key: 'fields', label: 'Field Group', visible: true },
				{ key: count, label: taxonomy ? 'Terms' : 'Posts', visible: true, sort: 'number' },
				{ key: 'revision', label: 'Revision', visible: false, sort: 'number' },
				{ key: 'by', label: 'By', visible: false },
				{ key: 'status', label: 'Status', visible: true },
				{ key: 'date', label: 'Date', visible: false },
				{ key: 'created', label: 'Created At', visible: false },
			],
			filters: [
				{ key: related, type: 'select', label: taxonomy ? 'Post types' : 'Taxonomies', split: true, visible: true },
				{ key: 'fields', type: 'select', label: 'Field Group', visible: false },
				{ key: count, type: 'select', label: taxonomy ? 'Terms Count' : 'Posts Count', visible: false },
				{ key: 'status', type: 'select', label: 'Status', visible: true },
				{ key: 'date', type: 'select', label: 'Date', visible: false },
				{ key: 'date', type: 'date', label: 'On date', visible: false },
				{ key: 'date', type: 'dateRange', label: 'Date range', visible: false },
			],
		} ),
		rowSelector: '[data-' + prefix + '-row]',
		views: LIFECYCLE_VIEWS,
		bulk: {
			actions: BULK_ACTIONS,
			run: ( action, ids ) => lifecycle( action as LifecycleAction, ids ),
			idOf: ( row ) => row.dataset.wpeRowId ?? '',
			eligible: ( row ) => row.dataset.wpeExisting !== '1',
			canApply: lifecycleActionApplies,
			keepControlsEnabled: taxonomy,
		},
		settingsButton: document.getElementById( prefix + '-table-settings' ),
		settingsPanel: document.getElementById( prefix + '-table-settings-panel' ),
		defaultRowsToggle: document.getElementById( prefix + '-show-default' ) as HTMLInputElement | null,
	};
}
