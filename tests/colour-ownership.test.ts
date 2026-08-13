import { describe, expect, it } from 'vitest';

import { BasesPropertiesRenderer } from '../src/integrations/bases/bases-properties-renderer';
import { FileExplorerIconRenderer } from '../src/services/file-explorer-icon-renderer';
import { MetadataPropertiesRenderer } from '../src/services/metadata-properties-renderer';

interface ColourRendererInternals {
	applyColour(element: HTMLElement, color: string): void;
	clearAll(): void;
	clearWithin(root: HTMLElement): void;
	styledElements: Set<HTMLElement>;
}

interface PropertiesRendererInternals {
	colourPropertyValue(element: HTMLElement, color: string): void;
	releaseRemovedNode(node: Node): void;
	clearAll(): void;
	styledElements: Set<HTMLElement>;
}

interface ExplorerRendererInternals {
	applyRule(title: HTMLElement, content: HTMLElement, rule: {
		showIcon: boolean;
		colourFilename: boolean;
		icon: string;
		color: string;
	}): void;
	clearTitle(title: HTMLElement): void;
	styledElements: Set<HTMLElement>;
}

function basesInternals(): ColourRendererInternals {
	return new BasesPropertiesRenderer({} as never, () => [], () => true) as unknown as ColourRendererInternals;
}

function propertiesInternals(): PropertiesRendererInternals {
	return new MetadataPropertiesRenderer({} as never, () => [], () => true) as unknown as PropertiesRendererInternals;
}

function explorerInternals(): ExplorerRendererInternals {
	return new FileExplorerIconRenderer({} as never, {} as never, () => [], () => [], () => []) as unknown as ExplorerRendererInternals;
}

describe('Bases inline colour ownership', () => {
	it('returns an element with no previous colour to its native state', () => {
		const renderer = basesInternals();
		const element = document.createElement('span');
		renderer.applyColour(element, '#5ff762');
		renderer.clearAll();
		expect(element.style.color).toBe('');
	});

	it('restores a previous third-party inline colour', () => {
		const renderer = basesInternals();
		const element = document.createElement('span');
		element.style.color = 'rebeccapurple';
		renderer.applyColour(element, '#5ff762');
		renderer.clearAll();
		expect(element.style.color).toBe('rebeccapurple');
	});

	it('tracks the browser-serialised applied colour for cleanup', () => {
		const renderer = basesInternals();
		const element = document.createElement('span');
		renderer.applyColour(element, '#5ff762');
		expect(element.style.color).toBe('rgb(95, 247, 98)');
		renderer.clearAll();
		expect(element.style.color).toBe('');
	});

	it('preserves a newer third-party colour during cleanup', () => {
		const renderer = basesInternals();
		const element = document.createElement('span');
		renderer.applyColour(element, '#5ff762');
		element.style.color = 'hotpink';
		renderer.clearAll();
		expect(element.style.color).toBe('hotpink');
	});

	it('does not duplicate ownership when applied repeatedly', () => {
		const renderer = basesInternals();
		const element = document.createElement('span');
		renderer.applyColour(element, '#5ff762');
		renderer.applyColour(element, '#ff0000');
		expect(renderer.styledElements.size).toBe(1);
	});

	it('removes the plugin-owned class during cleanup', () => {
		const renderer = basesInternals();
		const element = document.createElement('span');
		renderer.applyColour(element, '#5ff762');
		renderer.clearAll();
		expect(element.classList.contains('metadata-visuals-bases-coloured')).toBe(false);
	});

	it('releases tracked nested values when a removed Bases subtree is cleared', () => {
		const renderer = basesInternals();
		const subtree = document.createElement('div');
		const first = document.createElement('span');
		const second = document.createElement('span');
		subtree.append(first, second);
		renderer.applyColour(first, '#5ff762');
		renderer.applyColour(second, '#5ff762');
		renderer.clearWithin(subtree);
		expect(renderer.styledElements.size).toBe(0);
	});
});

describe('Properties removed-node ownership cleanup', () => {
	it('releases a removed tracked Properties value', () => {
		const renderer = propertiesInternals();
		const element = document.createElement('span');
		renderer.colourPropertyValue(element, '#5ff762');
		renderer.releaseRemovedNode(element);
		expect(renderer.styledElements.size).toBe(0);
		expect(element.classList.contains('metadata-visuals-property-coloured')).toBe(false);
	});

	it('releases every tracked Properties value in a removed subtree', () => {
		const renderer = propertiesInternals();
		const subtree = document.createElement('div');
		const first = document.createElement('span');
		const second = document.createElement('span');
		subtree.append(first, second);
		renderer.colourPropertyValue(first, '#5ff762');
		renderer.colourPropertyValue(second, '#5ff762');
		renderer.releaseRemovedNode(subtree);
		expect(renderer.styledElements.size).toBe(0);
	});
});

describe('File Explorer inline colour ownership', () => {
	it('restores a filename colour when the renderer still owns it', () => {
		const renderer = explorerInternals();
		const title = document.createElement('div');
		const content = document.createElement('span');
		title.append(content);
		content.style.color = 'rebeccapurple';
		renderer.applyRule(title, content, {
			showIcon: false,
			colourFilename: true,
			icon: 'tag',
			color: '#5ff762',
		});
		renderer.clearTitle(title);
		expect(content.style.color).toBe('rebeccapurple');
	});

	it('preserves a newer File Explorer filename colour', () => {
		const renderer = explorerInternals();
		const title = document.createElement('div');
		const content = document.createElement('span');
		title.append(content);
		renderer.applyRule(title, content, {
			showIcon: false,
			colourFilename: true,
			icon: 'tag',
			color: '#5ff762',
		});
		content.style.color = 'hotpink';
		renderer.clearTitle(title);
		expect(content.style.color).toBe('hotpink');
		expect(renderer.styledElements.size).toBe(0);
	});
});
