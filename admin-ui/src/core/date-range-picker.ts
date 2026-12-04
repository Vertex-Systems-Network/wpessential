import { icon } from './controls';

export interface DateRangePicker {
	element: HTMLDivElement;
	setVisible: ( visible: boolean ) => void;
	clear: () => void;
	fromValue: () => string;
	toValue: () => string;
}

type Preset = 'today' | 'yesterday' | 'week' | 'month' | 'year' | 'custom';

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

export function createDateRangePicker(label: string): DateRangePicker {
	const element = el('div', { class: 'wpe-ui-date-range' });
	const summary = el('input', { type: 'text', class: 'wpe-ui-input wpe-ui-date-range__summary', readonly: '', placeholder: label, 'aria-label': label });
	const trigger = el('button', { type: 'button', class: 'wpe-ui-button wpe-ui-button--ghost wpe-ui-button--icon', 'aria-label': 'Choose ' + label.toLowerCase(), title: 'Choose ' + label.toLowerCase() });
	trigger.innerHTML = icon('calendar', 16);
	const clearButton = el('button', { type: 'button', class: 'wpe-ui-button wpe-ui-button--ghost wpe-ui-button--icon', 'aria-label': 'Clear ' + label.toLowerCase(), title: 'Clear ' + label.toLowerCase() });
	clearButton.innerHTML = icon('x', 14);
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
	const startLabel = el('label', { class: 'wpe-ui-date-range__time' }, 'Start time');
	const startTime = el('input', { type: 'time', class: 'wpe-ui-input', 'aria-label': 'Start time' });
	const endLabel = el('label', { class: 'wpe-ui-date-range__time' }, 'End time');
	const endTime = el('input', { type: 'time', class: 'wpe-ui-input', 'aria-label': 'End time' });
	startLabel.append(startTime);
	endLabel.append(endTime);
	times.append(startLabel, endLabel);
	const footer = el('div', { class: 'wpe-ui-date-range__footer' });
	const selection = el('span', { class: 'wpe-ui-date-range__selection', 'aria-live': 'polite' });
	const done = el('button', { type: 'button', class: 'wpe-ui-button wpe-ui-button--primary wpe-ui-button--sm' }, 'Done');
	footer.append(selection, done);
	content.append(calendarHeader, calendars, times, footer);
	panel.append(sidebar, content);
	element.append(summary, trigger, clearButton, panel);

	let from = '';
	let to = '';
	let activePreset: Preset | '' = '';
	let shownMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
	const presetButtons = new Map<Preset, HTMLButtonElement>();
	const presets: Array<[Preset, string]> = [
		[ 'today', 'Today' ], [ 'yesterday', 'Yesterday' ], [ 'week', 'This week' ],
		[ 'month', 'This month' ], [ 'year', 'This year' ], [ 'custom', 'Custom' ],
	];

	const calendar = (monthDate: Date): HTMLDivElement => {
		const month = el('div', { class: 'wpe-ui-date-range__month' });
		month.append(el('strong', { class: 'wpe-ui-date-range__month-title' }, monthDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })));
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
				role: 'gridcell',
				'aria-label': new Date(monthDate.getFullYear(), monthDate.getMonth(), day).toLocaleDateString(),
				'aria-pressed': String(edge !== ''),
			}, String(day));
			button.addEventListener('click', () => {
				activePreset = 'custom';
				if ( from === '' || to !== '' ) {
					from = key;
					to = '';
					if ( startTime.value === '' ) startTime.value = '00:00';
				} else if ( key < from ) {
					to = from;
					from = key;
					if ( endTime.value === '' ) endTime.value = '23:59';
				} else {
					to = key;
					if ( endTime.value === '' ) endTime.value = '23:59';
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
		monthLabel.textContent = firstMonth + ' – ' + secondMonth;
		calendars.replaceChildren(calendar(shownMonth), calendar(new Date(shownMonth.getFullYear(), shownMonth.getMonth() + 1, 1)));
		for ( const [ key, button ] of presetButtons ) {
			const selected = key === activePreset;
			button.classList.toggle('is-active', selected);
			button.setAttribute('aria-pressed', String(selected));
		}
		const fromText = from ? from + ' ' + (startTime.value || '00:00') : 'Choose a start date';
		const toText = to ? to + ' ' + (endTime.value || '23:59') : 'Choose an end date';
		selection.textContent = fromText + ' – ' + toText;
		summary.value = from && to ? fromText + ' – ' + toText : from ? fromText + ' – …' : '';
	};

	for ( const [ key, title ] of presets ) {
		const button = el('button', { type: 'button', class: 'wpe-ui-date-range__preset', 'aria-pressed': 'false' }, title);
		button.addEventListener('click', () => {
			const now = new Date();
			const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
			let start = today;
			let finish = today;
			if ( key === 'yesterday' ) start = finish = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
			if ( key === 'week' ) {
				const offset = (today.getDay() + 6) % 7;
				start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
			}
			if ( key === 'month' ) start = new Date(today.getFullYear(), today.getMonth(), 1);
			if ( key === 'year' ) start = new Date(today.getFullYear(), 0, 1);
			if ( key === 'custom' ) {
				if ( from === '' ) from = dateKey(today);
				if ( to === '' ) to = from;
				if ( startTime.value === '' ) startTime.value = '00:00';
				if ( endTime.value === '' ) endTime.value = '23:59';
				activePreset = 'custom';
			} else {
				from = dateKey(start);
				to = dateKey(finish);
				startTime.value = '00:00';
				endTime.value = dateKey(finish) === dateKey(today)
					? String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0')
					: '23:59';
				activePreset = key;
			}
			shownMonth = new Date(Number(from.slice(0, 4)), Number(from.slice(5, 7)) - 1, 1);
			render();
		});
		presetButtons.set(key, button);
		sidebar.append(button);
	}

	previous.addEventListener('click', () => { shownMonth = new Date(shownMonth.getFullYear(), shownMonth.getMonth() - 1, 1); render(); });
	next.addEventListener('click', () => { shownMonth = new Date(shownMonth.getFullYear(), shownMonth.getMonth() + 1, 1); render(); });
	startTime.addEventListener('change', render);
	endTime.addEventListener('change', render);
	trigger.addEventListener('click', () => {
		if ( from ) shownMonth = new Date(Number(from.slice(0, 4)), Number(from.slice(5, 7)) - 1, 1);
		render();
		panel.hidden = ! panel.hidden;
	});
	clearButton.addEventListener('click', () => { from = ''; to = ''; activePreset = ''; startTime.value = ''; endTime.value = ''; render(); });
	done.addEventListener('click', () => { panel.hidden = true; });
	document.addEventListener('click', (event) => { if ( ! element.contains(event.target as Node) ) panel.hidden = true; });
	render();
	return {
		element,
		setVisible: (visible) => { element.hidden = ! visible; },
		clear: () => { from = ''; to = ''; activePreset = ''; startTime.value = ''; endTime.value = ''; render(); },
		fromValue: () => localDate(from, startTime.value || '00:00'),
		toValue: () => localDate(to, endTime.value || '23:59'),
	};
}
