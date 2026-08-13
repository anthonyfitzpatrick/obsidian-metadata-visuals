import { describe, expect, it } from 'vitest';

import { FileExplorerIconRenderer } from '../src/services/file-explorer-icon-renderer';
import {
	collectFileExplorerTitlePaths,
	getFirstSmartFolderRulesByValue,
	getSmartFolderAggregateStatus,
} from '../src/services/file-explorer-refresh';
import {
	getMetadataPropertyValue,
	normalizeMetadataRuleValue,
} from '../src/services/metadata-rule-values';
import type { MetadataVisualRule } from '../src/types';

function makeRule(overrides: Partial<MetadataVisualRule> = {}): MetadataVisualRule {
	return {
		id: 'rule',
		field: 'Status',
		value: 'Draft',
		icon: 'tag',
		color: '#5ff762',
		colourFilename: true,
		showIcon: true,
		target: 'both',
		...overrides,
	};
}

function makeFileTitle(path: string): HTMLElement {
	const row = document.createElement('div');
	row.className = 'nav-file-title';
	row.setAttribute('data-path', path);
	row.innerHTML = '<span class="nav-file-title-content">Note</span>';
	return row;
}

function makeFolderTitle(path: string): HTMLElement {
	const row = document.createElement('div');
	row.className = 'nav-folder-title';
	row.setAttribute('data-path', path);
	row.innerHTML = '<span class="nav-folder-title-content">Folder</span>';
	return row;
}

interface ExplorerMutationInternals {
	start(): void;
	clearAll(): void;
	suppressMutationRefresh: boolean;
	pendingPaths: Set<string>;
}

describe('File Explorer mutation path collection', () => {
	it('ignores an unrelated editor mutation', () => {
		const editor = document.createElement('div');
		editor.className = 'cm-editor';
		expect(collectFileExplorerTitlePaths(editor)).toEqual(new Set());
	});

	it('ignores an unrelated toolbar mutation', () => {
		const toolbar = document.createElement('div');
		toolbar.className = 'workspace-tab-header-container';
		expect(collectFileExplorerTitlePaths(toolbar)).toEqual(new Set());
	});

	it('ignores an unrelated SVG mutation', () => {
		const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
		expect(collectFileExplorerTitlePaths(svg)).toEqual(new Set());
	});

	it('collects a newly added file title path', () => {
		expect(collectFileExplorerTitlePaths(makeFileTitle('notes/draft.md')))
			.toEqual(new Set(['notes/draft.md']));
	});

	it('collects all unique file paths from an added subtree', () => {
		const subtree = document.createElement('div');
		subtree.append(
			makeFileTitle('notes/complete.md'),
			makeFileTitle('notes/draft.md'),
			makeFileTitle('notes/draft.md'),
		);
		expect(collectFileExplorerTitlePaths(subtree))
			.toEqual(new Set(['notes/complete.md', 'notes/draft.md']));
	});

	it('collects a folder title path', () => {
		expect(collectFileExplorerTitlePaths(makeFolderTitle('projects')))
			.toEqual(new Set(['projects']));
	});

	it('collects the containing title for a mutation inside a visible row', () => {
		const title = makeFileTitle('notes/draft.md');
		const child = title.querySelector('.nav-file-title-content');
		expect(child).not.toBeNull();
		expect(collectFileExplorerTitlePaths(child as HTMLElement))
			.toEqual(new Set(['notes/draft.md']));
	});

	it('does not classify unrelated workspace DOM as a full refresh request', () => {
		const unrelated = document.createElement('div');
		unrelated.innerHTML = '<span>cursor update</span>';
		expect(collectFileExplorerTitlePaths(unrelated).size).toBe(0);
	});

	it('does not collect plugin-owned icon mutations outside a File Explorer row', () => {
		const icon = document.createElement('span');
		icon.className = 'metadata-visuals-file-icon';
		expect(collectFileExplorerTitlePaths(icon)).toEqual(new Set());
	});

	it('does not schedule work for mutations while renderer changes are suppressed', async () => {
		const containerEl = document.createElement('div');
		const app = { workspace: { containerEl } };
		const renderer = new FileExplorerIconRenderer(app as never, {} as never, () => [], () => [], () => []) as unknown as ExplorerMutationInternals;
		renderer.start();
		renderer.suppressMutationRefresh = true;
		containerEl.append(makeFileTitle('notes/draft.md'));
		await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
		expect(renderer.pendingPaths).toEqual(new Set());
		renderer.clearAll();
	});
});

describe('smart-folder status aggregation', () => {
	it('returns To Do when all recognised children are To Do', () => {
		expect(getSmartFolderAggregateStatus(['To Do', 'To Do'])).toBe('To Do');
	});

	it('returns Done when all recognised children are Done', () => {
		expect(getSmartFolderAggregateStatus(['Done', 'Done'])).toBe('Done');
	});

	it('returns In Progress for a To Do and Done mix', () => {
		expect(getSmartFolderAggregateStatus(['To Do', 'Done'])).toBe('In Progress');
	});

	it('returns In Progress when any child is explicitly In Progress', () => {
		expect(getSmartFolderAggregateStatus(['Done', 'In Progress'])).toBe('In Progress');
	});

	it('returns no state when there are no recognised statuses', () => {
		expect(getSmartFolderAggregateStatus([])).toBeNull();
	});

	it('does not assign a state to unrecognised statuses', () => {
		expect(getSmartFolderAggregateStatus(['Blocked'])).toBeNull();
	});

	it('uses the current normalisation before aggregation', () => {
		const statuses = ['🔴 To Do', '🟢 Done'].map(normalizeMetadataRuleValue);
		expect(getSmartFolderAggregateStatus(statuses)).toBe('In Progress');
	});

	it('keeps the first configured smart-folder rule for duplicate statuses', () => {
		const first = makeRule({ id: 'first', value: 'To Do', color: 'red' });
		const second = makeRule({ id: 'second', value: 'To Do', color: 'blue' });
		expect(getFirstSmartFolderRulesByValue([first, second]).get('To Do')?.id).toBe('first');
		expect(getFirstSmartFolderRulesByValue([second, first]).get('To Do')?.id).toBe('second');
	});

	it('normalises duplicate smart-folder rule values before retaining the first rule', () => {
		const first = makeRule({ id: 'first', value: '🔴 To Do', color: 'red' });
		const second = makeRule({ id: 'second', value: 'To Do', color: 'blue' });
		expect(getFirstSmartFolderRulesByValue([first, second]).get('To Do')?.id).toBe('first');
	});

	it('uses the canonical key identity when reading Smart Folder statuses', () => {
		expect(getMetadataPropertyValue({ sTaTuS: 'To Do' }, 'STATUS')).toBe('To Do');
	});
});
