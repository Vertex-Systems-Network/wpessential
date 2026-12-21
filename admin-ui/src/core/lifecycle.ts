// Shared row actions for builder lists (Post Types, Taxonomies), WordPress-style: Edit, Publish /
// Deactivate, Lock / Unlock, Trash; in the Trash: Restore and Delete permanently. Destructive actions
// confirm in the toolkit dialog. Buttons use the toolkit button colours for their state.
import { confirmDialog } from './dialog';

export type LifecycleAction = 'trash' | 'restore' | 'delete' | 'lock' | 'unlock' | 'publish' | 'disable' | 'duplicate';

export interface LifecycleDefinition {
	id: string;
	status: string;
	revision: number;
	payload: Record< string, unknown >;
}

export interface LifecycleContext< T extends LifecycleDefinition = LifecycleDefinition > {
	/** Plural and singular nouns for messages: "custom post types" / "custom post type". */
	noun: { one: string; many: string };
	/** Sends one action for one definition through the page's AJAX routes. */
	send: ( action: LifecycleAction, definition: T ) => Promise< void >;
	duplicate?: ( definition: T ) => Promise< void >;
	/** Module-specific confirmation text for destructive actions. */
	confirmationMessage?: Partial< Record< 'trash' | 'delete', string > >;
}

export const isLocked = ( definition: LifecycleDefinition ): boolean => definition.payload.locked === true;
export const isTrashed = ( definition: LifecycleDefinition ): boolean => definition.payload.trashed === true;

function button( label: string, variant: string, action: LifecycleAction | 'edit', id: string ): HTMLButtonElement {
	const element = document.createElement( 'button' );
	element.type = 'button';
	element.className = 'wpe-ui-row-action';
	element.textContent = label;
	if ( action === 'duplicate' ) {
		element.dataset.wpeDuplicate = id;
		return element;
	}
	element.dataset.variant = variant;
	element.dataset.wpeRowAction = action;
	element.dataset.wpeRowId = id;
	return element;
}

type RowAction = LifecycleAction | 'edit';
interface ActionState {
	status: string;
	locked: boolean;
	trashed: boolean;
}

interface ActionSpec {
	label: string;
	variant: string;
	applies: ( state: ActionState ) => boolean;
}

// Trusted behavior stays in code. Schemas can only select registered IDs.
const actions: Record<RowAction, ActionSpec> = {
	edit: { label: 'Edit', variant: 'secondary', applies: ( state ) => ! state.trashed },
	duplicate: { label: 'Duplicate', variant: 'secondary', applies: ( state ) => ! state.trashed },
	publish: { label: 'Publish', variant: 'primary', applies: ( state ) => ! state.trashed && state.status !== 'published' },
	disable: { label: 'Deactivate', variant: 'ghost', applies: ( state ) => ! state.trashed && state.status === 'published' },
	lock: { label: 'Lock', variant: 'ghost', applies: ( state ) => ! state.trashed && ! state.locked },
	unlock: { label: 'Unlock', variant: 'ghost', applies: ( state ) => state.locked },
	trash: { label: 'Trash', variant: 'danger', applies: ( state ) => ! state.trashed && ! state.locked },
	restore: { label: 'Restore', variant: 'secondary', applies: ( state ) => state.trashed },
	delete: { label: 'Delete permanently', variant: 'danger', applies: ( state ) => state.trashed && ! state.locked },
};

function actionState( definition: LifecycleDefinition ): ActionState {
	return { status: definition.status, locked: isLocked( definition ), trashed: isTrashed( definition ) };
}

function applicableAction( action: string, state: ActionState ): boolean {
	return action !== 'edit' && Object.prototype.hasOwnProperty.call( actions, action )
		&& actions[ action as LifecycleAction ].applies( state );
}

export function canRunLifecycle( action: string, definition: LifecycleDefinition ): boolean {
	return applicableAction( action, actionState( definition ) );
}

export function rowActions( definition: LifecycleDefinition, allowed?: readonly RowAction[] ): HTMLElement {
	const wrap = document.createElement( 'div' );
	wrap.className = 'wpe-ui-row-actions';
	wrap.setAttribute( 'aria-label', 'Row actions' );
	const state = actionState( definition );
	const order: RowAction[] = state.trashed
		? [ 'restore', 'delete' ]
		: [ 'edit', 'duplicate', 'publish', 'disable', 'lock', 'unlock', 'trash' ];
	for ( const action of order ) {
		if ( allowed !== undefined && ( ! Array.isArray( allowed ) || ! allowed.includes( action ) ) ) continue;
		const spec = actions[ action ];
		const enabled = spec.applies( state );
		if ( ! enabled && action !== 'trash' && action !== 'delete' ) continue;
		const label = action === 'publish' && state.status !== 'draft' ? 'Activate' : spec.label;
		const element = button( label, spec.variant, action, definition.id );
		if ( ! enabled ) {
			element.disabled = true;
			element.title = action === 'trash' ? 'Locked: unlock it to move it to the Trash.' : 'Locked: unlock it to delete permanently.';
		}
		if ( wrap.childElementCount ) wrap.append( document.createTextNode( ' | ' ) );
		wrap.append( element );
	}
	return wrap;
}

/** Marks a row with its state so list views and filters can select it. */
export function markRow( row: HTMLElement, definition: LifecycleDefinition ): void {
	row.dataset.wpeStatus = definition.status;
	row.dataset.wpeLocked = isLocked( definition ) ? '1' : '0';
	row.dataset.wpeTrashed = isTrashed( definition ) ? '1' : '0';
	row.dataset.wpeRowId = definition.id;
}

const CONFIRM: Partial< Record< LifecycleAction, ( n: number, ctx: { noun: { one: string; many: string } } ) => { title: string; message: string; confirm: string } > > = {
	trash: ( n, ctx ) => ( {
		title: n === 1 ? `Move this ${ ctx.noun.one } to the Trash?` : `Move ${ n } ${ ctx.noun.many } to the Trash?`,
		message: 'Published items are disabled first. You can restore them from the Trash.',
		confirm: 'Move to Trash',
	} ),
	delete: ( n, ctx ) => ( {
		title: n === 1 ? `Delete this ${ ctx.noun.one } permanently?` : `Delete ${ n } ${ ctx.noun.many } permanently?`,
		message: 'This cannot be undone.',
		confirm: 'Delete permanently',
	} ),
};

/**
 * Runs one action on one or more definitions (bulk actions pass several). Items the action does
 * not apply to are skipped: locked items are never trashed or deleted, as in the backend.
 * Returns the number of items changed.
 */
export async function runLifecycle< T extends LifecycleDefinition >( action: LifecycleAction, definitions: T[], ctx: LifecycleContext< T > ): Promise< number > {
	const seen = new Set<string>();
	const applicable = definitions.filter( ( definition ) => {
		if ( ! definition.id || seen.has( definition.id ) || ! canRunLifecycle( action, definition ) ) return false;
		seen.add( definition.id );
		return true;
	} );
	if ( applicable.length === 0 ) {
		return 0;
	}
	const prompt = CONFIRM[ action ]?.( applicable.length, ctx );
	if ( prompt ) {
		const message = ( action === 'trash' || action === 'delete' ? ctx.confirmationMessage?.[ action ] : undefined ) ?? prompt.message;
		const ok = await confirmDialog( { title: prompt.title, message, confirmLabel: prompt.confirm, tone: 'danger' } );
		if ( ! ok ) {
			return 0;
		}
	}
	let changed = 0;
	for ( const definition of applicable ) {
		if ( ! canRunLifecycle( action, definition ) ) continue;
		if ( action === 'duplicate' ) {
			if ( ctx.duplicate ) await ctx.duplicate( definition );
			else throw new Error( 'Duplicate is unavailable.' );
		} else {
			await ctx.send( action, definition );
		}
		changed++;
	}
	return changed;
}

export const BULK_ACTIONS = ( view: string ): Array< [ LifecycleAction, string ] > =>
	view === 'trash'
		? [
				[ 'restore', actions.restore.label ],
				[ 'delete', actions.delete.label ],
		  ]
		: [
				[ 'duplicate', actions.duplicate.label ],
				[ 'publish', view === 'draft' ? 'Publish' : view === 'disabled' ? 'Activate' : 'Publish / Activate' ],
				[ 'disable', actions.disable.label ],
				[ 'lock', actions.lock.label ],
				[ 'unlock', actions.unlock.label ],
				[ 'trash', 'Move to Trash' ],
		  ];

/** Keep bulk menus scoped to actions that can change at least one selected row. */
export function lifecycleActionApplies( action: string, row: HTMLTableRowElement ): boolean {
	return applicableAction( action, {
		trashed: row.dataset.wpeTrashed === '1',
		locked: row.dataset.wpeLocked === '1',
		status: row.dataset.wpeStatus ?? '',
	} );
}

/** List views: All (not trashed), Active, Draft, Inactive, Locked, Trash. */
export const LIFECYCLE_VIEWS = [
	{ key: 'all', label: 'All', match: ( row: HTMLElement ) => row.dataset.wpeTrashed !== '1' },
	{ key: 'published', label: 'Active', match: ( row: HTMLElement ) => row.dataset.wpeTrashed !== '1' && row.dataset.wpeStatus === 'published' },
	{ key: 'draft', label: 'Draft', match: ( row: HTMLElement ) => row.dataset.wpeTrashed !== '1' && row.dataset.wpeStatus === 'draft' },
	{ key: 'disabled', label: 'Inactive', match: ( row: HTMLElement ) => row.dataset.wpeTrashed !== '1' && row.dataset.wpeStatus === 'disabled' },
	{ key: 'locked', label: 'Locked', match: ( row: HTMLElement ) => row.dataset.wpeLocked === '1' },
	{ key: 'trash', label: 'Trash', match: ( row: HTMLElement ) => row.dataset.wpeTrashed === '1' },
];

/** Reuse list eligibility and labels without dispatching a row click from the editor. */
export function editorLifecycleActions( parent: HTMLElement, record: LifecycleDefinition, run: ( action: 'lock' | 'trash' ) => Promise<void> ): void {
	for ( const action of [ 'lock', 'trash' ] as const ) {
		if ( !canRunLifecycle( action, record ) ) continue;
		const control = document.createElement( 'button' );
		control.type = 'button';
		control.dataset.editorAction = action;
		control.className = 'wpe-ui-button wpe-ui-button--' + ( action === 'trash' ? 'danger' : 'secondary' );
		control.textContent = action === 'trash' ? 'Move to Trash' : actions.lock.label + ' this entry';
		control.onclick = () => { void run( action ); };
		parent.append( control );
	}
}
