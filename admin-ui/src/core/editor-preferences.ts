export type EditorPreference = { key: string; title: string; initial: boolean };

/** Wizard and field extensions share one storage policy, including legacy values. */
export function preferenceSwitch( prefix: string, setting: EditorPreference ) {
	const label = document.createElement( 'label' );
	label.className = 'wpe-ui-check';
	const toggle = document.createElement( 'input' );
	toggle.type = 'checkbox';
	toggle.setAttribute( 'role', 'switch' );
	const storage = 'wpessential.' + prefix + '.' + setting.key;
	toggle.checked = setting.initial;
	try {
		const value = window.localStorage.getItem( storage );
		if ( value !== null ) toggle.checked = value === '1' || value === 'on';
	} catch { /* Retain the configured default when storage is blocked. */ }
	toggle.defaultChecked = toggle.checked;
	toggle.addEventListener( 'change', () => {
		toggle.defaultChecked = toggle.checked;
		try {
			window.localStorage.setItem( storage, toggle.checked ? '1' : '0' );
		} catch { /* Keep the selection for this visit. */ }
	} );
	label.append( toggle, document.createTextNode( setting.title ) );
	return { label, toggle };
}
