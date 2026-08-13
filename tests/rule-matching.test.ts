import { describe, expect, it } from 'vitest';
import { TFile } from 'obsidian';

import { MetadataRuleMatcher } from '../src/services/metadata-rule-matcher';
import {
	metadataRuleFieldsMatch,
	metadataRuleValueMatches,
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

function matchFrontmatter(frontmatter: Record<string, unknown>, rule: MetadataVisualRule): MetadataVisualRule | null {
	const file = new TFile();
	const app = {
		metadataCache: {
			getFileCache: () => ({ frontmatter }),
		},
	};
	return new MetadataRuleMatcher(app as never, () => [rule]).matchFile(file);
}

describe('Metadata Visuals rule value matching', () => {
	it('matches an exact string', () => {
		expect(metadataRuleValueMatches('Draft', 'Draft')).toBe(true);
	});

	it('rejects a different string', () => {
		expect(metadataRuleValueMatches('Review', 'Draft')).toBe(false);
	});

	it('normalises surrounding whitespace', () => {
		expect(metadataRuleValueMatches('  Draft  ', ' Draft ')).toBe(true);
	});

	it('normalises supported leading status emoji', () => {
		expect(normalizeMetadataRuleValue('🔴 Draft')).toBe('Draft');
		expect(metadataRuleValueMatches('🟠 Review', 'Review')).toBe(true);
	});

	it('matches number values', () => {
		expect(metadataRuleValueMatches(42, '42')).toBe(true);
	});

	it('matches boolean values', () => {
		expect(metadataRuleValueMatches(true, 'true')).toBe(true);
	});

	it('matches a scalar contained in an array', () => {
		expect(metadataRuleValueMatches(['Editing', 'Draft'], 'Draft')).toBe(true);
	});

	it('rejects an array with no matching scalar', () => {
		expect(metadataRuleValueMatches(['Editing', 'Review'], 'Draft')).toBe(false);
	});

	it('rejects null and undefined values', () => {
		expect(metadataRuleValueMatches(null, 'Draft')).toBe(false);
		expect(metadataRuleValueMatches(undefined, 'Draft')).toBe(false);
	});

	it('rejects object values', () => {
		expect(metadataRuleValueMatches({ value: 'Draft' }, 'Draft')).toBe(false);
	});

	it('rejects a blank rule value in the production matcher path', () => {
		expect(matchFrontmatter({ Status: 'Draft' }, makeRule({ value: '' }))).toBeNull();
	});

	it('retains the current Properties field comparison behaviour', () => {
		expect(metadataRuleFieldsMatch('Status', 'status')).toBe(true);
		expect(metadataRuleFieldsMatch('publication-state', 'Stage')).toBe(false);
	});

	it('retains the File Explorer matcher field-key casing behaviour', () => {
		expect(matchFrontmatter({ status: 'Draft' }, makeRule({ field: 'Status' }))).toBeNull();
	});
});
