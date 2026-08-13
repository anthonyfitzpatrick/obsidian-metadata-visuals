export function makeTableProperty(propertyId: string, valueMarkup: string): HTMLElement {
	const root = document.createElement('div');
	root.innerHTML = `<div class="bases-td" data-property="${propertyId}"><div class="bases-metadata-value metadata-property-value">${valueMarkup}</div></div>`;
	return root.firstElementChild as HTMLElement;
}

export function makeCardProperty(propertyId: string, valueMarkup: string): HTMLElement {
	const root = document.createElement('div');
	root.innerHTML = `<div class="bases-cards-property" data-property="${propertyId}"><div class="bases-cards-line bases-rendered-value">${valueMarkup}</div></div>`;
	return root.firstElementChild as HTMLElement;
}
