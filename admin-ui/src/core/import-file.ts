export function bindImportFile( target: HTMLElement, source: HTMLTextAreaElement, status: HTMLElement, controls: HTMLElement ): void {
	const input = document.createElement( 'input' );
	input.type = 'file';
	input.accept = '.json,application/json';
	input.hidden = true;
	const pick = document.createElement( 'button' );
	pick.type = 'button';
	pick.className = 'wpe-ui-button wpe-ui-button--secondary wpe-ui-button--sm';
	pick.textContent = 'Choose or drop JSON';
	controls.prepend( pick, input );
	let version = 0;
	source.addEventListener( 'input', () => { version++; } );
	const load = async ( files: FileList | null ) => {
		const request = ++version;
		const file = files?.[ 0 ];
		if ( !file || source.disabled || source.readOnly ) return;
		if ( files.length !== 1 || !/\.json$/i.test( file.name ) || file.size > 2097152 ) {
			status.textContent = 'Choose one JSON file up to 2 MB.';
			return;
		}
		try {
			const value = await file.text();
			if ( version !== request || !source.isConnected || source.disabled ) return;
			if ( source.maxLength > 0 && value.length > source.maxLength ) {
				status.textContent = 'This file exceeds the import limit of ' + source.maxLength + ' characters.';
				return;
			}
			source.value = value;
			source.dispatchEvent( new Event( 'input', { bubbles: true } ) );
			source.focus();
		} catch { status.textContent = 'Unable to read the selected file.'; }
	};
	pick.onclick = () => input.click();
	input.onchange = () => { void load( input.files ); input.value = ''; };
	target.addEventListener( 'dragover', event => {
		if ( event.dataTransfer?.types.includes( 'Files' ) ) event.preventDefault();
	} );
	target.addEventListener( 'drop', event => {
		if ( !event.dataTransfer?.files.length ) return;
		event.preventDefault();
		void load( event.dataTransfer.files );
	} );
}
