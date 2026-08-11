import { parsePropertyId } from 'obsidian';

import type { BasesPropertyId } from 'obsidian';

/** A native Bases property whose note field and value element are unambiguous. */
export interface BasesPropertyTarget {
	container: HTMLElement;
	field: string;
	valueEl: HTMLElement;
}

const PROPERTY_CONTAINER_SELECTOR = [
	'.bases-td[data-property]',
	'.bases-cards-property[data-property]',
].join(', ');
const METADATA_VALUE_SELECTOR = '.bases-metadata-value.metadata-property-value';

/**
 * Isolates the native Bases DOM contract used by Metadata Visuals.
 *
 * The public Bases API does not expose the built-in view's cells. In Obsidian
 * 1.12.7, native table and card property containers expose the full property
 * ID in data-property and render note values below
 * .bases-metadata-value.metadata-property-value. This adapter deliberately
 * knows no list-view selectors: list items do not expose a reliable property
 * ID and must remain untouched.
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

	/** Locates exactly one native note-property value widget below the container. */
	private getValueRoot(container: HTMLElement): HTMLElement | null {
		const valueRoots = Array.from(container.querySelectorAll<HTMLElement>(METADATA_VALUE_SELECTOR));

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

		const text = valueRoot.textContent?.trim() ?? '';

		if (!text || valueRoot.querySelector('input, textarea, select, button')) {
			return null;
		}

		if (valueRoot.childElementCount === 0) {
			return valueRoot;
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

}
