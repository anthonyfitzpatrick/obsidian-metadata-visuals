import type { App, CachedMetadata, TFile } from 'obsidian';

import { MetadataVisualRule } from '../types';
import {
	getMetadataPropertyValue,
	metadataRuleFieldsMatch,
	metadataRuleValueMatches,
} from './metadata-rule-values';

/**
 * Returns the first eligible configured rule matching one property/value pair.
 *
 * Settings order is the precedence contract across every Metadata Visuals
 * surface. Callers can narrow their eligible rules for a surface, but must not
 * reverse, sort, or overwrite the configured sequence before calling this
 * helper.
 */
export function findMatchingMetadataRule(
	rules: Iterable<MetadataVisualRule>,
	field: string,
	actualValue: unknown,
	isEligible: (rule: MetadataVisualRule) => boolean = () => true,
): MetadataVisualRule | null {
	for (const rule of rules) {
		if (
			!isEligible(rule)
			|| rule.field.trim() === ''
			|| rule.value.trim() === ''
			|| !metadataRuleFieldsMatch(rule.field, field)
		) {
			continue;
		}

		if (metadataRuleValueMatches(actualValue, rule.value)) {
			return rule;
		}
	}

	return null;
}

/**
 * Resolves the first configured rule matching any property supplied by a
 * caller. This is used when a surface evaluates an entire frontmatter object
 * rather than one already-identified field/value pair.
 */
export function findFirstMatchingMetadataRule(
	rules: Iterable<MetadataVisualRule>,
	getPropertyValue: (field: string) => unknown,
	isEligible: (rule: MetadataVisualRule) => boolean = () => true,
): MetadataVisualRule | null {
	for (const rule of rules) {
		const field = rule.field.trim();
		if (!field) {
			continue;
		}

		const match = findMatchingMetadataRule(
			[rule],
			field,
			getPropertyValue(field),
			isEligible,
		);
		if (match) {
			return match;
		}
	}

	return null;
}

/**
 * Matches markdown notes against the configured metadata visual rules.
 *
 * This service deliberately does not know anything about File Explorer DOM
 * rendering. It answers one question only: given a note, which rule should be
 * applied to it? Keeping matching separate from rendering makes it easier to
 * reason about frontmatter behaviour and avoids coupling metadata decisions to
 * the UI implementation.
 */
export class MetadataRuleMatcher {
	constructor(
		private readonly app: App,
		private readonly getRules: () => MetadataVisualRule[],
	) {}

	/**
	 * Returns the first rule that matches a markdown file's frontmatter.
	 *
	 * Obsidian's metadata cache is used instead of reading files from disk. That
	 * keeps matching fast during File Explorer refreshes and uses the same parsed
	 * frontmatter representation Obsidian exposes to other plugins.
	 */
	matchFile(file: TFile): MetadataVisualRule | null {
		const cache = this.app.metadataCache.getFileCache(file);
		if (!cache?.frontmatter) {
			return null;
		}

		return this.matchFrontmatter(cache, this.getRules());
	}

	/**
	 * Iterates rules in settings order and returns the first matching note rule.
	 *
	 * Rules targeted only at folders are skipped here because note rows and
	 * smart folder rows are rendered through different paths. Empty placeholder
	 * rules are also skipped so incomplete settings rows do not accidentally
	 * match every note.
	 */
	private matchFrontmatter(
		cache: CachedMetadata,
		rules: MetadataVisualRule[],
	): MetadataVisualRule | null {
		return findFirstMatchingMetadataRule(
			rules,
			(field) => getMetadataPropertyValue(cache.frontmatter, field),
			(rule) => rule.target !== 'folders' && rule.icon.trim() !== '',
		);
	}

}
