type Run = ( operation: () => Promise<void> ) => Promise<void>;

export function editorRunner( root: HTMLElement, notice: ( message: string, error?: boolean ) => void ): Run {
	let busy = false;
	return async operation => {
		if ( busy ) return;
		busy = true;
		root.setAttribute( 'aria-busy', 'true' );
		try {
			notice( '' );
			await operation();
		} catch ( error ) {
			notice( error instanceof Error ? error.message : 'The requested change could not be completed.', true );
		} finally {
			busy = false;
			root.removeAttribute( 'aria-busy' );
		}
	};
}

interface EditorWorkflow<T> {
	run: Run;
	prepare: () => T | null;
	validate: ( input: T, saving: boolean ) => Promise<boolean> | boolean;
	save: ( input: T ) => Promise<void>;
	clear?: () => void;
	reveal?: () => void;
	blocked?: () => void;
	validateButton?: HTMLElement | null;
}

export function bindEditorWorkflow<T>( form: HTMLFormElement, workflow: EditorWorkflow<T> ): void {
	let version = 0;
	const changed = (): void => {
		version++;
		workflow.clear?.();
	};
	form.addEventListener( 'input', changed );
	form.addEventListener( 'change', changed );
	const execute = ( save: boolean ): void => {
		void workflow.run( async () => {
			const input = workflow.prepare();
			if ( input === null ) return;
			const started = version;
			const result = workflow.validate( input, save );
			const valid = typeof result === 'boolean' ? result : await result;
			if ( version !== started ) {
				workflow.clear?.();
				throw new Error( 'The form changed during validation. Review the changes and try again.' );
			}
			if ( !save || !valid ) workflow.reveal?.();
			if ( !save ) return;
			if ( !valid ) {
				workflow.blocked?.();
				return;
			}
			await workflow.save( input );
		} );
	};
	form.addEventListener( 'submit', event => {
		event.preventDefault();
		execute( true );
	} );
	workflow.validateButton?.addEventListener( 'click', () => execute( false ) );
}
