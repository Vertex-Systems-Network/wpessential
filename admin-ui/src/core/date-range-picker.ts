import { icon } from './controls';

export interface DateRangePicker {
	element: HTMLDivElement;
	setVisible: ( visible: boolean ) => void;
	clear: () => void;
	fromValue: () => string;
	toValue: () => string;
}

type Preset = 'today' | 'yesterday' | 'week' | 'previousWeek' | 'month' | 'previousMonth' | 'year' | 'previousYear' | 'custom';

function el<K extends keyof HTMLElementTagNameMap>(
	tag: K,
	attrs: Record<string, string> = {},
	text = ''
): HTMLElementTagNameMap[K] {
	const node = document.createElement(tag);
	for ( const [ key, value ] of Object.entries(attrs) ) node.setAttribute(key, value);
	if ( text !== '' ) node.textContent = text;
	return node;
}

function dateKey(date: Date): string {
	return String(date.getFullYear()) + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
}

function localDate(key: string, time: string): string {
	return key && time ? key + 'T' + time : '';
}

function displayDate( key: string ): string {
	if ( ! key ) return '';
	const [ year = 0, month = 1, day = 1 ] = key.split( '-' ).map( Number );
	return `${ String( day ).padStart( 2, '0' ) }/${ String( month ).padStart( 2, '0' ) }/${ year }`;
}

interface TimeControl {
	element: HTMLDivElement;
	value: () => string;
	setValue: ( value: string ) => void;
	close: () => void;
}

function formatTime( value: string ): string {
	const [ rawHour, rawMinute ] = value.split( ':' );
	const hour = Number( rawHour );
	return `${ hour % 12 || 12 }:${ rawMinute ?? '00' } ${ hour < 12 ? 'AM' : 'PM' }`;
}

function createTimeControl( label: string, initial: string, changed: () => void, beforeOpen: () => void ): TimeControl {
	const element = el( 'div', { class: 'wpe-ui-timepicker' } );
	const trigger = el( 'button', { type: 'button', class: 'wpe-ui-button wpe-ui-button--ghost wpe-ui-timepicker__trigger', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' } );
	const labelText = el( 'span', { class: 'wpe-ui-timepicker__label' }, label );
	const valueText = el( 'strong', { class: 'wpe-ui-timepicker__value' } );
	const clock = el( 'span', { class: 'wpe-ui-timepicker__clock', 'aria-hidden': 'true' } );
	clock.innerHTML = icon( 'clock', 14 );
	trigger.append( labelText, valueText, clock );
	const panel = el( 'div', { class: 'wpe-ui-timepicker__panel', role: 'dialog', 'aria-label': `${ label } time`, hidden: '' } );
	const lists = el( 'div', { class: 'wpe-ui-timepicker__lists' } );
	const hours = el( 'div', { class: 'wpe-ui-timepicker__list', role: 'group', 'aria-label': 'Hour' } );
	const minutes = el( 'div', { class: 'wpe-ui-timepicker__list', role: 'group', 'aria-label': 'Minute' } );
	const periods = el( 'div', { class: 'wpe-ui-timepicker__period' } );
	const hourColumn = el( 'div', { class: 'wpe-ui-timepicker__column' } );
	const minuteColumn = el( 'div', { class: 'wpe-ui-timepicker__column' } );
	const periodColumn = el( 'div', { class: 'wpe-ui-timepicker__column' } );
	hourColumn.append( el( 'span', { class: 'wpe-ui-timepicker__column-label' }, 'Hour' ), hours );
	minuteColumn.append( el( 'span', { class: 'wpe-ui-timepicker__column-label' }, 'Minute' ), minutes );
	periodColumn.append( el( 'span', { class: 'wpe-ui-timepicker__column-label' }, 'Period' ), periods );
	const done = el( 'button', { type: 'button', class: 'wpe-ui-button wpe-ui-button--primary wpe-ui-button--sm' }, 'Done' );
	lists.append( hourColumn, minuteColumn, periodColumn );
	panel.append( lists, done );
	element.append( trigger, panel );
	let selected = initial || '00:00';
	let hour12 = Number( selected.slice( 0, 2 ) ) % 12 || 12;
	let minute = selected.slice( 3, 5 );
	let period = Number( selected.slice( 0, 2 ) ) < 12 ? 'AM' : 'PM';
	const hourButtons: HTMLButtonElement[] = [];
	const minuteButtons: HTMLButtonElement[] = [];
	const periodButtons = new Map<string, HTMLButtonElement>();
	const sync = (): void => {
		const hour24 = ( hour12 % 12 ) + ( period === 'PM' ? 12 : 0 );
		selected = String( hour24 ).padStart( 2, '0' ) + ':' + minute;
		valueText.textContent = formatTime( selected );
		trigger.setAttribute( 'aria-label', `${ label } ${ formatTime( selected ) }. Choose time` );
		for ( const [ index, button ] of hourButtons.entries() ) {
			const active = index + 1 === hour12;
			button.classList.toggle( 'is-active', active );
			button.setAttribute( 'aria-pressed', String( active ) );
		}
		for ( const [ index, button ] of minuteButtons.entries() ) {
			const active = String( index ).padStart( 2, '0' ) === minute;
			button.classList.toggle( 'is-active', active );
			button.setAttribute( 'aria-pressed', String( active ) );
		}
		for ( const [ value, button ] of periodButtons ) {
			const active = value === period;
			button.classList.toggle( 'is-active', active );
			button.setAttribute( 'aria-pressed', String( active ) );
		}
	};
	for ( let hour = 1; hour <= 12; hour++ ) {
		const button = el( 'button', { type: 'button', class: 'wpe-ui-timepicker__option', 'aria-label': `${ label} hour ${ hour }`, 'aria-pressed': 'false' }, String( hour ) );
		button.addEventListener( 'click', () => { hour12 = hour; sync(); changed(); } );
		hourButtons.push( button );
		hours.append( button );
	}
	for ( let value = 0; value < 60; value++ ) {
		const text = String( value ).padStart( 2, '0' );
		const button = el( 'button', { type: 'button', class: 'wpe-ui-timepicker__option', 'aria-label': `${ label} minute ${ text }`, 'aria-pressed': 'false' }, text );
		button.addEventListener( 'click', () => { minute = text; sync(); changed(); } );
		minuteButtons.push( button );
		minutes.append( button );
	}
	for ( const value of [ 'AM', 'PM' ] ) {
		const button = el( 'button', { type: 'button', class: 'wpe-ui-timepicker__option', 'aria-pressed': 'false' }, value );
		button.addEventListener( 'click', () => { period = value; sync(); changed(); } );
		periodButtons.set( value, button );
		periods.append( button );
	}
	const close = (): void => { panel.hidden = true; trigger.setAttribute( 'aria-expanded', 'false' ); };
	trigger.addEventListener( 'click', () => {
		// Close the other time picker only when opening this one. Calling beforeOpen
		// on every click closed this panel immediately before the toggle reopened it.
		if ( panel.hidden ) beforeOpen();
		panel.hidden = ! panel.hidden;
		trigger.setAttribute( 'aria-expanded', String( ! panel.hidden ) );
		if ( ! panel.hidden ) {
			hourButtons[ hour12 - 1 ]?.scrollIntoView( { block: 'nearest' } );
			minuteButtons[ Number( minute ) ]?.scrollIntoView( { block: 'nearest' } );
		}
	} );
	sync();
	return {
		element,
		value: () => selected,
		setValue: ( value ) => {
			selected = value || '00:00';
			const hour = Number( selected.slice( 0, 2 ) );
			hour12 = hour % 12 || 12;
			minute = selected.slice( 3, 5 ) || '00';
			period = hour < 12 ? 'AM' : 'PM';
			sync();
		},
		close,
	};
}

export function createDateRangePicker(label: string): DateRangePicker {
	const element = el('div', { class: 'wpe-ui-date-range' });
	const summary = el('input', { type: 'text', class: 'wpe-ui-input wpe-ui-date-range__summary', readonly: '', placeholder: label, 'aria-label': label });
	const control = el( 'div', { class: 'wpe-ui-date-range__control' } );
	const trigger = el('button', { type: 'button', class: 'wpe-ui-button wpe-ui-button--secondary wpe-ui-button--icon wpe-ui-date-range__icon', 'aria-label': 'Choose ' + label.toLowerCase() });
	trigger.innerHTML = icon('calendar', 16);
	const panel = el('div', { class: 'wpe-ui-date-range__panel', role: 'dialog', 'aria-label': label, hidden: '' });
	const sidebar = el('aside', { class: 'wpe-ui-date-range__sidebar', 'aria-label': 'Date range presets' });
	const content = el('div', { class: 'wpe-ui-date-range__content' });
	const calendarHeader = el('div', { class: 'wpe-ui-date-range__calendar-header' });
	const previous = el('button', { type: 'button', class: 'wpe-ui-button wpe-ui-button--ghost wpe-ui-button--icon', 'aria-label': 'Previous month' });
	previous.innerHTML = icon('chevron-left', 16);
	const monthLabel = el('strong', { class: 'wpe-ui-date-range__months' });
	const next = el('button', { type: 'button', class: 'wpe-ui-button wpe-ui-button--ghost wpe-ui-button--icon', 'aria-label': 'Next month' });
	next.innerHTML = icon('chevron-right', 16);
	calendarHeader.append(previous, monthLabel, next);
	const calendars = el('div', { class: 'wpe-ui-date-range__calendars' });
	const times = el('div', { class: 'wpe-ui-date-range__times' });
	const footer = el('div', { class: 'wpe-ui-date-range__footer' });
	const selection = el('span', { class: 'wpe-ui-date-range__selection', 'aria-live': 'polite' });
	const clearButton = el('button', { type: 'button', class: 'wpe-ui-button wpe-ui-button--ghost wpe-ui-button--sm' }, 'Clear');
	const closeButton = el('button', { type: 'button', class: 'wpe-ui-button wpe-ui-button--secondary wpe-ui-button--sm' }, 'Close');
	const done = el('button', { type: 'button', class: 'wpe-ui-button wpe-ui-button--primary wpe-ui-button--sm' }, 'Done');
	const footerActions = el('div', { class: 'wpe-ui-date-range__actions' } );
	footerActions.append( clearButton, closeButton, done );
	footer.append(selection, footerActions);
	content.append(calendarHeader, calendars, times, footer);
	panel.append(sidebar, content);
	control.append( summary, trigger );
	element.append( control, panel );

	let from = '';
	let to = '';
	let activePreset: Preset | '' = '';
	let shownMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
	const presetButtons = new Map<Preset, HTMLButtonElement>();
	const timeControls: TimeControl[] = [];
	const closeTimeControls = (): void => { for ( const picker of timeControls ) picker.close(); };
	const startTime = createTimeControl( 'Start time', '00:00', () => render(), closeTimeControls );
	const endTime = createTimeControl( 'End time', '23:59', () => render(), closeTimeControls );
	timeControls.push( startTime, endTime );
	times.append( startTime.element, endTime.element );
	const presets: Array<[Preset, string]> = [
		[ 'today', 'Today' ], [ 'yesterday', 'Yesterday' ], [ 'week', 'This week' ],
		[ 'previousWeek', 'Previous week' ], [ 'month', 'This month' ], [ 'previousMonth', 'Previous month' ],
		[ 'year', 'This year' ], [ 'previousYear', 'Previous year' ], [ 'custom', 'Custom' ],
	];

	const calendar = (monthDate: Date, calendarIndex: number): HTMLDivElement => {
		const month = el('div', { class: 'wpe-ui-date-range__month' });
		const title = el( 'button', { type: 'button', class: 'wpe-ui-date-range__month-title', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' } );
		title.textContent = monthDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
		const picker = el( 'div', { class: 'wpe-ui-date-range__month-picker', role: 'dialog', 'aria-label': 'Choose month and year', hidden: '' } );
		const monthSelect = el( 'select', { class: 'wpe-ui-input', 'aria-label': 'Month', 'data-wpe-native': '' } );
		const yearSelect = el( 'select', { class: 'wpe-ui-input', 'aria-label': 'Year', 'data-wpe-native': '' } );
		for ( let index = 0; index < 12; index++ ) {
			const option = el( 'option', { value: String( index ) }, new Date( 2020, index, 1 ).toLocaleDateString( undefined, { month: 'long' } ) );
			option.selected = index === monthDate.getMonth();
			monthSelect.append( option );
		}
		for ( let year = 1900; year <= 2100; year++ ) {
			const option = el( 'option', { value: String( year ) }, String( year ) );
			option.selected = year === monthDate.getFullYear();
			yearSelect.append( option );
		}
		const selectMonth = (): void => {
			const chosen = new Date( Number( yearSelect.value ), Number( monthSelect.value ), 1 );
			shownMonth = calendarIndex === 0 ? chosen : new Date( chosen.getFullYear(), chosen.getMonth() - 1, 1 );
			render();
		};
		monthSelect.addEventListener( 'change', selectMonth );
		yearSelect.addEventListener( 'change', selectMonth );
		picker.append( monthSelect, yearSelect );
		title.addEventListener( 'click', () => {
			const opening = picker.hidden;
			for ( const other of calendars.querySelectorAll< HTMLElement >( '.wpe-ui-date-range__month-picker' ) ) other.hidden = true;
			for ( const other of calendars.querySelectorAll< HTMLButtonElement >( '.wpe-ui-date-range__month-title' ) ) other.setAttribute( 'aria-expanded', 'false' );
			picker.hidden = ! opening;
			title.setAttribute( 'aria-expanded', String( opening ) );
		} );
		month.append( title, picker );
		const grid = el('div', { class: 'wpe-ui-date-range__grid', role: 'grid' });
		for ( const weekday of [ 'Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa' ] ) grid.append(el('span', { class: 'wpe-ui-datepicker__weekday', role: 'columnheader' }, weekday));
		const first = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1).getDay();
		for ( let blank = 0; blank < first; blank++ ) grid.append(el('span', { class: 'wpe-ui-datepicker__blank', role: 'presentation' }));
		const days = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate();
		for ( let day = 1; day <= days; day++ ) {
			const key = dateKey(new Date(monthDate.getFullYear(), monthDate.getMonth(), day));
			const inRange = from !== '' && to !== '' && key >= from && key <= to;
			const edge = key === from ? ' is-start' : key === to ? ' is-end' : '';
			const button = el('button', {
				type: 'button',
				class: 'wpe-ui-date-range__day' + (inRange ? ' is-in-range' : '') + edge,
				'data-date': key,
				role: 'gridcell',
				'aria-label': new Date(monthDate.getFullYear(), monthDate.getMonth(), day).toLocaleDateString(),
				'aria-pressed': String(edge !== ''),
			}, String(day));
			button.addEventListener('click', () => {
				closeTimeControls();
				// Keep the selected month anchored after rebuilding both calendar grids.
				shownMonth = new Date( monthDate.getFullYear(), monthDate.getMonth(), 1 );
				activePreset = 'custom';
				if ( from === '' || to !== '' ) {
					from = key;
					to = '';
					if ( startTime.value() === '' ) startTime.setValue( '00:00' );
				} else if ( key < from ) {
					to = from;
					from = key;
					if ( endTime.value() === '' ) endTime.setValue( '23:59' );
				} else {
					to = key;
					if ( endTime.value() === '' ) endTime.setValue( '23:59' );
				}
				render();
			});
			grid.append(button);
		}
		month.append(grid);
		return month;
	};

	const render = (): void => {
		const firstMonth = shownMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
		const secondMonth = new Date(shownMonth.getFullYear(), shownMonth.getMonth() + 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
		monthLabel.textContent = from && to
			? `${ displayDate( from ) } – ${ displayDate( to ) }`
			: firstMonth + ' – ' + secondMonth;
		calendars.replaceChildren(calendar(shownMonth, 0), calendar(new Date(shownMonth.getFullYear(), shownMonth.getMonth() + 1, 1), 1));
		for ( const [ key, button ] of presetButtons ) {
			const selected = key === activePreset;
			button.classList.toggle('is-active', selected);
			button.setAttribute('aria-pressed', String(selected));
		}
		const fromText = from ? displayDate( from ) : 'Choose a start date';
		const toText = to ? displayDate( to ) : 'Choose an end date';
		selection.textContent = from ? fromText + ' ' + formatTime( startTime.value() ) + ' – ' + ( to ? toText + ' ' + formatTime( endTime.value() ) : 'Choose an end date' ) : fromText + ' – ' + toText;
		summary.value = from && to ? fromText + ' – ' + toText : from ? fromText + ' – …' : '';
		trigger.hidden = false;
	};

	for ( const [ key, title ] of presets ) {
		const button = el('button', { type: 'button', class: 'wpe-ui-date-range__preset', 'aria-pressed': 'false' }, title);
		button.addEventListener('click', () => {
			closeTimeControls();
			const now = new Date();
			const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
			let start = today;
			let finish = today;
			if ( key === 'yesterday' ) start = finish = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
			if ( key === 'week' ) {
				const offset = (today.getDay() + 6) % 7;
				start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
				finish = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
			}
			if ( key === 'previousWeek' ) {
				const offset = (today.getDay() + 6) % 7;
				finish = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset - 1);
				start = new Date(finish.getFullYear(), finish.getMonth(), finish.getDate() - 6);
			}
			if ( key === 'month' ) start = new Date(today.getFullYear(), today.getMonth(), 1);
			if ( key === 'previousMonth' ) {
				start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
				finish = new Date(today.getFullYear(), today.getMonth(), 0);
			}
			if ( key === 'year' ) { start = new Date(today.getFullYear(), 0, 1); finish = today; }
			if ( key === 'previousYear' ) {
				start = new Date(today.getFullYear() - 1, 0, 1);
				finish = new Date(today.getFullYear() - 1, 11, 31);
			}
			if ( key === 'custom' ) {
				if ( activePreset === '' ) { from = ''; to = ''; }
				if ( startTime.value() === '' ) startTime.setValue( '00:00' );
				if ( endTime.value() === '' ) endTime.setValue( '23:59' );
				activePreset = 'custom';
			} else {
				from = dateKey(start);
				to = dateKey(finish);
				startTime.setValue( '00:00' );
				endTime.setValue( dateKey(finish) === dateKey(today)
					? String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0')
					: '23:59' );
				activePreset = key;
			}
			shownMonth = from
				? new Date(Number(from.slice(0, 4)), Number(from.slice(5, 7)) - 1, 1)
				: new Date(today.getFullYear(), today.getMonth(), 1);
			render();
		});
		presetButtons.set(key, button);
		sidebar.append(button);
	}

	previous.addEventListener('click', () => { closeTimeControls(); shownMonth = new Date(shownMonth.getFullYear(), shownMonth.getMonth() - 1, 1); render(); });
	next.addEventListener('click', () => { closeTimeControls(); shownMonth = new Date(shownMonth.getFullYear(), shownMonth.getMonth() + 1, 1); render(); });
	const toggleCalendar = (): void => {
		closeTimeControls();
		if ( from ) shownMonth = new Date(Number(from.slice(0, 4)), Number(from.slice(5, 7)) - 1, 1);
		render();
		panel.hidden = ! panel.hidden;
		trigger.setAttribute( 'aria-expanded', String( ! panel.hidden ) );
	};
	trigger.addEventListener('click', toggleCalendar);
	summary.addEventListener( 'click', toggleCalendar );
	const closePicker = (): void => { panel.hidden = true; closeTimeControls(); trigger.setAttribute( 'aria-expanded', 'false' ); };
	const clearRange = (): void => {
		closeTimeControls();
		from = '';
		to = '';
		activePreset = '';
		startTime.setValue( '00:00' );
		endTime.setValue( '23:59' );
		render();
	};
	clearButton.addEventListener( 'click', clearRange );
	closeButton.addEventListener( 'click', closePicker );
	done.addEventListener('click', closePicker);
	panel.addEventListener( 'keydown', ( event ) => { if ( event.key === 'Escape' ) { closePicker(); trigger.focus(); } } );
	document.addEventListener('click', (event) => {
		const target = event.target as Element | null;
		// A date click rebuilds the grids and detaches its target before bubbling here.
		// Use the original event path so that click is not mistaken for an outside click.
		if ( ! event.composedPath().includes( element ) ) { closePicker(); }
		else if ( ! target?.closest( '.wpe-ui-timepicker' ) ) closeTimeControls();
	});
	render();
	return {
		element,
		setVisible: ( visible ) => {
			element.hidden = ! visible;
			if ( ! visible ) closePicker();
		},
		clear: clearRange,
		fromValue: () => localDate(from, startTime.value()),
		toValue: () => localDate(to, endTime.value()),
	};
}
