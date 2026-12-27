import type { CodeEditor } from './snippet-source';

/** A bounded preview of the source and its visible range. */
export function codeOverview( area: HTMLTextAreaElement, current: () => CodeEditor | null ) {
	const frame = document.createElement( 'div' );
	frame.dir = 'ltr';
	frame.className = 'wpe-code-frame';
	const map = document.createElement( 'canvas' );
	map.width = 96;
	map.height = 400;
	map.tabIndex = 0;
	map.setAttribute( 'role', 'slider' );
	map.setAttribute( 'aria-label', 'Code overview' );
	map.setAttribute( 'aria-orientation', 'vertical' );
	map.setAttribute( 'aria-valuemin', '0' );
	map.setAttribute( 'aria-valuemax', '100' );
	area.before( frame );
	const pane = document.createElement( 'div' );
	pane.className = 'wpe-code-pane';
	pane.append( area );
	frame.append( pane, map );
	const scroller = () => current()?.getScrollerElement?.() ?? area;
	let pending = 0;
	let lines: string[] = [];
	const draw = () => {
		pending = 0;
		const ctx = map.getContext( '2d' );
		if ( !ctx ) return;
		const el = scroller();
		const total = Math.max( el.scrollHeight, 1 );
		ctx.clearRect( 0, 0, map.width, map.height );
		const step = Math.max( 1, Math.ceil( lines.length / 200 ) );
		for ( let i = 0; i < lines.length; i += step ) {
			const line = lines[ i ] ?? '';
			const start = line.search( /\S/ );
			if ( start < 0 ) continue;
			ctx.fillStyle = /[{}<>]/.test( line ) ? '#5487c9' : '#8091a7';
			ctx.fillRect( 3 + Math.min( start, 60 ), i * Math.min( 4, 400 / lines.length ), Math.min( line.trim().length, 90 ), 1.6 );
		}
		ctx.fillStyle = 'rgba(71,125,205,.18)';
		ctx.fillRect( 0, 400 * el.scrollTop / total, 96, 400 * el.clientHeight / total );
		map.setAttribute( 'aria-valuenow', String( Math.round( 100 * el.scrollTop / Math.max( 1, total - el.clientHeight ) ) ) );
	};
	const scroll = () => { if ( !pending ) pending = requestAnimationFrame( draw ); };
	const update = () => { lines = ( current()?.getValue() ?? area.value ).split( '\n' ); scroll(); };
	const move = ( top: number ) => {
		const cm = current();
		if ( cm?.scrollTo ) cm.scrollTo( null, top );
		else area.scrollTop = top;
		scroll();
	};
	const jump = ( event: PointerEvent ) => {
		const el = scroller();
		move( ( event.clientY - map.getBoundingClientRect().top ) / map.clientHeight * el.scrollHeight - el.clientHeight / 2 );
	};
	map.onpointerdown = event => { map.setPointerCapture( event.pointerId ); jump( event ); };
	map.onpointermove = event => { if ( map.hasPointerCapture( event.pointerId ) ) jump( event ); };
	map.onkeydown = event => {
		const el = scroller();
		const positions: Record<string,number> = { Home: 0, End: el.scrollHeight, ArrowDown: el.scrollTop + 40, ArrowUp: el.scrollTop - 40, PageDown: el.scrollTop + el.clientHeight, PageUp: el.scrollTop - el.clientHeight };
		const top = positions[ event.key ];
		if ( typeof top === 'number' ) { event.preventDefault(); move( top ); }
	};
	frame.addEventListener( 'scroll', scroll, true );
	new ResizeObserver( scroll ).observe( frame );
	return { frame, update };
}
