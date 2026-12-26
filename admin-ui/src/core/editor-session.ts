import { confirmDiscard } from './dialog';

/** One saved snapshot per editor. The module owns normalization and persistence. */
export function editorSession( root: HTMLElement, snapshot: () => string ) {
	let baseline: string | undefined;
	let confirming = false;
	const dirty = (): boolean => baseline !== undefined && root.isConnected && !root.hidden && snapshot() !== baseline;
	const warn = ( event: BeforeUnloadEvent ): void => {
		if ( !dirty() ) return;
		event.preventDefault();
		event.returnValue = true;
	};
	// Navigation can originate in another bundle. A dirty editor requires browser leave protection.
	const check = ( event: Event ): void => {
		if ( dirty() ) event.preventDefault();
	};
	const close = (): void => {
		baseline = undefined;
		window.removeEventListener( 'beforeunload', warn );
		document.removeEventListener( 'wpe:before-screen-replace', check );
		document.removeEventListener( 'wpe:screen', detach );
	};
	const detach = (): void => {
		if ( !root.isConnected ) close();
	};
	const capture = (): void => {
		baseline = snapshot();
		window.addEventListener( 'beforeunload', warn );
		document.addEventListener( 'wpe:before-screen-replace', check );
		document.addEventListener( 'wpe:screen', detach );
	};
	const allowDiscard = async ( prompt = confirmDiscard, setPending?: ( busy: boolean ) => void ): Promise<boolean> => {
		if ( confirming ) return false;
		if ( !dirty() ) return true;
		const previous = document.activeElement;
		const pending = snapshot();
		confirming = true;
		let accepted = false;
		try {
			setPending?.( true );
			accepted = await prompt() && root.isConnected && !root.hidden && pending === snapshot();
			return accepted;
		} finally {
			confirming = false;
			setPending?.( false );
			if ( !accepted && previous instanceof HTMLElement && previous.isConnected ) previous.focus();
		}
	};
	return { capture, close, dirty, allowDiscard };
}
