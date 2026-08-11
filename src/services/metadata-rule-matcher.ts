import type { App, CachedMetadata, TFile } from 'obsidian';

import { MetadataVisualRule } from '../types';
import { metadataRuleValueMatches } from './metadata-rule-values';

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
		for (const rule of rules) {
			if (rule.target === 'folders') {
				continue;
			}

			const field = rule.field.trim();
			const expectedValue = rule.value.trim();

			if (!field || !expectedValue || !rule.icon.trim()) {
				continue;
			}

			const actualValue: unknown = cache.frontmatter?.[field];
			if (metadataRuleValueMatches(actualValue, expectedValue)) {
				return rule;
			}
		}

		return null;
	}

}
