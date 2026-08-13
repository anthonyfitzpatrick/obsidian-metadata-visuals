import type { MetadataVisualRule } from '../types';
import { normalizeMetadataRuleValue } from './metadata-rule-values';

/** Native File Explorer title rows that expose a vault path. */
export const FILE_TITLE_SELECTOR = '.nav-file-title[data-path]';
export const FOLDER_TITLE_SELECTOR = '.nav-folder-title[data-path]';
export const EXPLORER_TITLE_SELECTOR = `${FILE_TITLE_SELECTOR}, ${FOLDER_TITLE_SELECTOR}`;

const STATUS_TODO = 'To Do';
const STATUS_IN_PROGRESS = 'In Progress';
const STATUS_DONE = 'Done';

/**
 * Returns the visible File Explorer paths affected by one workspace DOM node.
 * Nodes outside a File Explorer row deliberately produce no paths.
 */
export function collectFileExplorerTitlePaths(node: Node): Set<string> {
	const element = node.nodeType === Node.ELEMENT_NODE
		? node as HTMLElement
		: node.parentElement;
	if (!element) {
		return new Set<string>();
	}

	const titles = new Set<HTMLElement>();
	const containingTitle = element.closest<HTMLElement>(EXPLORER_TITLE_SELECTOR);
	if (containingTitle) {
		titles.add(containingTitle);
	}
	if (element.matches(EXPLORER_TITLE_SELECTOR)) {
		titles.add(element);
	}
	for (const title of Array.from(element.querySelectorAll<HTMLElement>(EXPLORER_TITLE_SELECTOR))) {
		titles.add(title);
	}

	const paths = new Set<string>();
	for (const title of titles) {
		const path = title.getAttribute('data-path');
		if (path) {
			paths.add(path);
		}
	}

	return paths;
}

/** Aggregates recognised smart-folder statuses using the current release semantics. */
export function getSmartFolderAggregateStatus(statuses: string[]): string | null {
	if (statuses.length === 0) {
		return null;
	}

	const hasDone = statuses.includes(STATUS_DONE);
	const hasTodo = statuses.includes(STATUS_TODO);
	if (statuses.includes(STATUS_IN_PROGRESS) || (hasDone && hasTodo)) {
		return STATUS_IN_PROGRESS;
	}

	return hasDone && !hasTodo
		? STATUS_DONE
		: hasTodo && !hasDone
			? STATUS_TODO
			: null;
}

/**
 * Builds a smart-folder status lookup without allowing later duplicate rules
 * to overwrite the first configured visual rule.
 */
export function getFirstSmartFolderRulesByValue(
	rules: Iterable<MetadataVisualRule>,
): Map<string, MetadataVisualRule> {
	const rulesByValue = new Map<string, MetadataVisualRule>();

	for (const rule of rules) {
		const value = normalizeMetadataRuleValue(rule.value);
		if (!rulesByValue.has(value)) {
			rulesByValue.set(value, rule);
		}
	}

	return rulesByValue;
}
