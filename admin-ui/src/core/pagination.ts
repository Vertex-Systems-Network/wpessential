import { icon } from './controls';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}): HTMLElementTagNameMap[K] {
	const node = document.createElement(tag);
	for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
	return node;
}

export interface PaginationControls {
	wrap: HTMLDivElement;
	update: (items: number, page: number, pageCount: number) => void;
}

/** Shared compact list pagination for data tables and directory screens. */
export function createPagination(id: string, onPage: (page: number) => void): PaginationControls {
	const wrap = el('div', { class: 'wpe-ui-tablenav__pages' });
	const count = el('span', { class: 'wpe-ui-tablenav__count' });
	const first = el('button', { type: 'button', class: 'wpe-ui-pagebtn', 'aria-label': 'First page' });
	first.innerHTML = icon('chevrons-left', 14);
	const prev = el('button', { type: 'button', class: 'wpe-ui-pagebtn', 'aria-label': 'Previous page' });
	prev.innerHTML = icon('chevron-left', 14);
	const input = el('input', { type: 'number', inputmode: 'numeric', min: '1', step: '1', required: '', class: 'wpe-ui-pageinput', id, 'aria-label': 'Current page', role: 'spinbutton', 'aria-valuemin': '1' });
	const total = el('span', { class: 'wpe-ui-tablenav__total' });
	const next = el('button', { type: 'button', class: 'wpe-ui-pagebtn', 'aria-label': 'Next page' });
	next.innerHTML = icon('chevron-right', 14);
	const last = el('button', { type: 'button', class: 'wpe-ui-pagebtn', 'aria-label': 'Last page' });
	last.innerHTML = icon('chevrons-right', 14);
	const paging = el('span', { class: 'wpe-ui-tablenav__paging' });
	paging.append(first, prev, input, total, next, last);
	wrap.append(count, paging);
	let pages = 1;
	first.addEventListener('click', () => onPage(1));
	prev.addEventListener('click', () => onPage(Number(input.value) - 1));
	next.addEventListener('click', () => onPage(Number(input.value) + 1));
	last.addEventListener('click', () => onPage(pages));
	input.addEventListener('keydown', (event) => {
		if ( [ 'e', 'E', '+', '-', '.' ].includes( event.key ) ) event.preventDefault();
	});
	input.addEventListener('input', () => {
		if ( input.value !== '' && ! /^\d+$/.test( input.value ) ) input.value = input.value.replace( /\D/g, '' );
	});
	const commitInput = (): void => {
		if ( input.value === '' || Number( input.value ) < 1 ) input.value = '1';
		input.value = String( Math.max( 1, Math.floor( Number( input.value ) ) ) );
		onPage( Number( input.value ) );
	};
	input.addEventListener( 'change', commitInput );
	input.addEventListener( 'blur', commitInput );
	input.addEventListener('keydown', (event) => {
		if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
			event.preventDefault();
			onPage(Number(input.value || '1') + (event.key === 'ArrowUp' ? 1 : -1));
		} else if (event.key === 'Enter') {
			event.preventDefault();
			commitInput();
		}
	});
	return {
		wrap,
		update(items, page, pageCount) {
			pages = pageCount;
			count.textContent = `${items} item${items === 1 ? '' : 's'}`;
			input.value = String(page);
			input.max = String(pageCount);
			input.setAttribute('aria-valuemax', String(pageCount));
			input.setAttribute('aria-valuenow', String(page));
			total.textContent = ` of ${pageCount} `;
			paging.hidden = pageCount <= 1;
			first.disabled = prev.disabled = page <= 1;
			next.disabled = last.disabled = page >= pageCount;
		},
	};
}
