import { parsePropertyId } from 'obsidian';

import type { BasesPropertyId } from 'obsidian';

/** A native Bases property whose note field and value element are unambiguous. */
export interface BasesPropertyTarget {
	container: HTMLElement;
	field: string;
	valueEl: HTMLElement;
}

const TABLE_PROPERTY_CONTAINER_SELECTOR = '.bases-td[data-property]';
const CARD_PROPERTY_CONTAINER_SELECTOR = '.bases-cards-property[data-property]';
const PROPERTY_CONTAINER_SELECTOR = [
	TABLE_PROPERTY_CONTAINER_SELECTOR,
	CARD_PROPERTY_CONTAINER_SELECTOR,
].join(', ');
const TABLE_METADATA_VALUE_SELECTOR = '.bases-metadata-value.metadata-property-value';
const CARD_RENDERED_VALUE_SELECTOR = '.bases-cards-line.bases-rendered-value';

/**
 * Isolates the native Bases DOM contract used by Metadata Visuals.
 *
 * The public Bases API does not expose the built-in view's cells. Native table
 * and card property containers expose the full property ID in
 * data-property, but their value widgets are view-specific. Tables use the
 * native metadata-property-value widget; Cards use a bases-rendered-value
 * line. This adapter deliberately knows no list-view selectors: list items do
 * not expose a reliable property ID and must remain untouched.
 */
export class BasesDomAdapter {
	/** Finds supported table/card property containers below one DOM root. */
	getPropertyContainers(root: HTMLElement): HTMLElement[] {
		const containers: HTMLElement[] = [];

		if (root.matches(PROPERTY_CONTAINER_SELECTOR)) {
			containers.push(root);
		}

		containers.push(...Array.from(root.querySelectorAll<HTMLElement>(PROPERTY_CONTAINER_SELECTOR)));
		return containers;
	}

	/** Returns the supported property container containing a changed DOM node. */
	getContainingPropertyContainer(node: Node): HTMLElement | null {
		const element = node.nodeType === Node.ELEMENT_NODE
			? node as HTMLElement
			: node.parentElement;
		return element?.closest<HTMLElement>(PROPERTY_CONTAINER_SELECTOR) ?? null;
	}

	/** Resolves one table/card container into a safe styling target. */
	resolvePropertyTarget(container: HTMLElement): BasesPropertyTarget | null {
		const propertyId = container.dataset.property;
		if (!propertyId) {
			return null;
		}

		let property: ReturnType<typeof parsePropertyId>;

		try {
			property = parsePropertyId(propertyId as BasesPropertyId);
		} catch {
			return null;
		}

		if (property.type !== 'note' || property.name.trim() === '') {
			return null;
		}

		const valueRoot = this.getValueRoot(container);
		const valueEl = valueRoot ? this.getScalarValueElement(valueRoot) : null;

		return valueEl
			? { container, field: property.name, valueEl }
			: null;
	}

	/** Locates the one native value widget supported for the container's view. */
	private getValueRoot(container: HTMLElement): HTMLElement | null {
		const selector = container.matches(CARD_PROPERTY_CONTAINER_SELECTOR)
			? CARD_RENDERED_VALUE_SELECTOR
			: TABLE_METADATA_VALUE_SELECTOR;
		const valueRoots = Array.from(container.querySelectorAll<HTMLElement>(selector));

		return valueRoots.length === 1 ? valueRoots[0] ?? null : null;
	}

	/**
	 * Returns only an atomic scalar display element.
	 *
	 * A single native multi-select pill is safe because its label has a stable
	 * class separate from the pill's remove control. Multiple pills and other
	 * ambiguous editor shapes remain intentionally unsupported. A direct text
	 * value, or one simple link, is also safe to colour without rewriting DOM.
	 */
	private getScalarValueElement(valueRoot: HTMLElement): HTMLElement | null {
		const text = valueRoot.textContent?.trim() ?? '';
		if (!text || valueRoot.querySelector('input, textarea, select, button')) {
			return null;
		}

		if (valueRoot.matches(CARD_RENDERED_VALUE_SELECTOR) && valueRoot.querySelector('.value-list-container')) {
			return this.getSingleCardValueListElement(valueRoot, text);
		}

		const pills = Array.from(valueRoot.querySelectorAll<HTMLElement>('.multi-select-pill'));
		if (pills.length > 1) {
			return null;
		}

		if (pills.length === 1) {
			const pill = pills[0];
			if (!pill) {
				return null;
			}

			const labels = Array.from(pill.querySelectorAll<HTMLElement>('.multi-select-pill-content'));
			const label = labels.length === 1 ? labels[0] : null;

			return label && label.textContent?.trim() ? label : null;
		}

		if (valueRoot.childElementCount === 0) {
			return valueRoot;
		}

		const linkTextElements = Array.from(valueRoot.querySelectorAll<HTMLElement>('.data-link-text'));
		const linkText = linkTextElements.length === 1 ? linkTextElements[0] : null;
		if (linkText && linkText.textContent?.trim() === text) {
			return linkText;
		}

		if (valueRoot.childElementCount !== 1) {
			return null;
		}

		const child = valueRoot.firstElementChild;
		if (!child?.instanceOf(HTMLElement) || child.childElementCount !== 0 || child.textContent?.trim() !== text) {
			return null;
		}

		return child;
	}

	/** Returns the one safe native Card list value, rejecting every mixed or multi-value shape. */
	private getSingleCardValueListElement(valueRoot: HTMLElement, valueText: string): HTMLElement | null {
		const valueLists = Array.from(valueRoot.querySelectorAll<HTMLElement>('.value-list-container'));
		if (valueRoot.childElementCount !== 1 || valueLists.length !== 1) {
			return null;
		}

		const valueList = valueLists[0];
		if (!valueList || valueRoot.firstElementChild !== valueList || valueList.childElementCount !== 1) {
			return null;
		}

		const valueElement = valueList.firstElementChild;
		const valueElements = Array.from(valueList.querySelectorAll<HTMLElement>('.value-list-element'));
		if (
			!valueElement?.instanceOf(HTMLElement)
			|| !valueElement.matches('.value-list-element')
			|| valueElement.childElementCount !== 0
			|| valueElements.length !== 1
		) {
			return null;
		}

		const elementText = valueElement.textContent?.trim() ?? '';
		const listText = valueList.textContent?.trim() ?? '';
		return elementText && elementText === listText && elementText === valueText
			? valueElement
			: null;
	}

}
