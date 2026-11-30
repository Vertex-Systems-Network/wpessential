// WPEssential controls: Elementor-style form controls (ported from hi-wpessential
// assets/js/wpe-controls.js). Each type builds { el, refresh } from a context
// { opt, label, get(), set( value ), device() }. Values are strings; composite controls
// (dimensions, typography, shadow, gradient, background, responsive) store JSON strings.

export interface ControlOptions {
	type?: string;
	min?: number;
	max?: number;
	step?: number;
	unit?: string;
	units?: string[];
	choices?: Record< string, string | [ string, string ] >;
	responsive?: boolean;
	placeholder?: string;
	tab?: string;
	literalColour?: boolean;
	defineColour?: boolean;
	defineTypography?: boolean;
}

export interface ControlContext {
	opt: ControlOptions;
	label?: string | undefined;
	get: () => string;
	set: ( value: string ) => void;
	device?: ( () => string ) | undefined;
}

export interface Control {
	el: HTMLElement;
	refresh: () => void;
	devices?: HTMLElement;
	refreshDevices?: () => void;
}

export interface ControlsConfig {
	palette?: Record< string, [ string, string ] >;
	typographyTokens?: Record< string, string >;
	themeFonts?: Array< { value: string; name: string; stack: string } >;
	googleList?: string;
	i18n?: Record< string, string >;
	/** Enabled breakpoints in cascade order, from Site Tools Kit → Layout → Breakpoints. */
	breakpoints?: Array< { key: string; label: string; width: number; dir: string; icon?: { id: number; url: string } } >;
	allBreakpoints?: Record< string, { label: string; width: number; on: boolean; dir: string; custom?: boolean; icon?: { id: number; url: string } } >;
	/** Site Tools Kit → Layout → Units: enabled built-in units and custom unit names. */
	units?: { builtin: string[]; on: string[]; custom: string[] };
}

type Json = Record< string, unknown >;
type Builder = ( ctx: ControlContext ) => Control;

const DEVICE_ICONS: Record< string, string > = {
	widescreen: '<rect x="1" y="4" width="22" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
	desktop: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
	laptop: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>',
	tablet_extra: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M18 12h.01"/>',
	tablet: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M11 18h2"/>',
	mobile_extra: '<rect x="2" y="7" width="20" height="10" rx="2"/><path d="M18 12h.01"/>',
	mobile: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
	mobile_small: '<rect x="8" y="4" width="8" height="16" rx="2"/><path d="M11 17h2"/>',
	mobile_tiny: '<rect x="9" y="5" width="6" height="14" rx="1.5"/><path d="M11 16h2"/>',
};

/** A field's units narrowed to the site's enabled units; custom units join any length field. */
function siteUnits( units: string[] ): string[] {
	const site = cfg.units;
	if ( ! site || units.length === 0 ) {
		return units;
	}
	const kept = units.filter( ( u ) => u === '' || ! site.builtin.includes( u ) || site.on.includes( u ) );
	const out = kept.length ? kept : units.slice( 0, 1 );
	return units.some( ( u ) => site.builtin.includes( u ) ) ? [ ...out, ...site.custom.filter( ( c ) => ! out.includes( c ) ) ] : out;
}

/** Enabled devices: [key, tooltip label, icon]. Falls back to desktop/tablet/phone. */
function devices(): Array< [ string, string, string, string ] > {
	const list = cfg.breakpoints?.length
		? cfg.breakpoints
		: [
				{ key: 'desktop', label: 'Desktop', width: 0, dir: '' },
				{ key: 'tablet', label: 'Tablet', width: 1023, dir: 'max' },
				{ key: 'mobile', label: 'Phone', width: 767, dir: 'max' },
			];
	return list.map( ( b ) => [
		b.key,
		b.dir === '' ? t( b.label ) : `${ t( b.label ) } · ${ b.dir === 'min' ? '≥' : '≤' } ${ b.width }px`,
		DEVICE_ICONS[ b.key ] ?? DEVICE_ICONS.desktop ?? '',
		b.icon?.url ?? '',
	] );
}

let cfg: ControlsConfig = {};
let googleList: Array< [ string, string, number[], number, number[] | null ] > | null = null;
const googleWaiters: Array< ( rows: NonNullable< typeof googleList > ) => void > = [];
const previewed: Record< string, true > = {};
const listeners: Array< () => void > = [];
let currentDevice = 'desktop';
let deviceObserver: ( ( device: string, width: number ) => void ) | undefined;

const t = ( text: string ): string => cfg.i18n?.[ text ] ?? text;

export function configure( config: ControlsConfig ): void {
	cfg = config;
}

/* ------------------------------------------------------------------ helpers */

type Attrs = Record< string, string | number | boolean | null | undefined | EventListener >;

export function h( tag: string, attrs: Attrs = {}, children: Array< Node | string | null | undefined > = [] ): HTMLElement {
	const el = document.createElement( tag );
	for ( const [ key, value ] of Object.entries( attrs ) ) {
		if ( key === 'class' ) {
			el.className = String( value );
		} else if ( key === 'text' ) {
			el.textContent = String( value );
		} else if ( key === 'html' ) {
			el.innerHTML = String( value );
		} else if ( key.startsWith( 'on' ) && typeof value === 'function' ) {
			el.addEventListener( key.slice( 2 ), value );
		} else if ( value !== false && value !== null && value !== undefined ) {
			el.setAttribute( key, value === true ? '' : String( value ) );
		}
	}
	for ( const child of children ) {
		if ( child ) {
			el.append( child );
		}
	}
	return el;
}

function svg( body: string, size = 14 ): string {
	return `<svg viewBox="0 0 24 24" width="${ size }" height="${ size }" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ body }</svg>`;
}

function deviceIcon( body: string, size = 14, url = '' ): HTMLElement {
	const icon = h( 'span', { class: 'wpec-devices__icon' } );
	if ( url ) {
		icon.append( h( 'img', { src: url, width: size, height: size, alt: '' } ) );
	} else {
		icon.innerHTML = svg( body, size );
	}
	return icon;
}

// Flat line icons (24×24, stroke) used by the controls; never text glyphs.
const ICONS: Record< string, string > = {
	'chevron-down': '<path d="m6 9 6 6 6-6"/>',
	'chevron-left': '<path d="m15 18-6-6 6-6"/>',
	'chevron-right': '<path d="m9 18 6-6-6-6"/>',
	'chevrons-left': '<path d="m11 17-5-5 5-5"/><path d="m18 17-5-5 5-5"/>',
	'chevrons-right': '<path d="m6 17 5-5-5-5"/><path d="m13 17 5-5-5-5"/>',
	x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
	minus: '<path d="M5 12h14"/>',
	'case-upper': '<path d="m3 15 4-8 4 8"/><path d="M4 13h6"/><path d="M15 11h4.5a2 2 0 0 1 0 4H15V7h4a2 2 0 0 1 0 4"/>',
	'case-lower': '<circle cx="7" cy="12" r="3"/><path d="M10 9v6"/><circle cx="17" cy="12" r="3"/><path d="M14 7v8"/>',
	'case-sensitive': '<path d="m3 15 4-8 4 8"/><path d="M4 13h6"/><circle cx="18" cy="12" r="3"/><path d="M21 9v6"/>',
	type: '<path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/>',
	italic: '<path d="M19 4h-9"/><path d="M14 20H5"/><path d="M15 4 9 20"/>',
	underline: '<path d="M6 4v6a6 6 0 0 0 12 0V4"/><path d="M4 20h16"/>',
