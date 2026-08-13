import { describe, expect, it } from 'vitest';
import { TFile } from 'obsidian';

import {
	findFirstMatchingMetadataRule,
	findMatchingMetadataRule,
	MetadataRuleMatcher,
} from '../src/services/metadata-rule-matcher';
import { getFirstMatchingMetadataPropertyRules } from '../src/services/metadata-properties-renderer';
import {
	getMetadataPropertyValue,
	metadataRuleFieldsMatch,
	metadataRuleValueMatches,
	normalizeMetadataPropertyKey,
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

function matchFrontmatter(
	frontmatter: Record<string, unknown>,
	rules: MetadataVisualRule | MetadataVisualRule[],
): MetadataVisualRule | null {
	const file = new TFile();
	const app = {
		metadataCache: {
			getFileCache: () => ({ frontmatter }),
		},
	};
	return new MetadataRuleMatcher(app as never, () => Array.isArray(rules) ? rules : [rules]).matchFile(file);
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

	it('uses one canonical case-insensitive property-key identity', () => {
		expect(normalizeMetadataPropertyKey(' StAtUs ')).toBe('status');
		expect(getMetadataPropertyValue({ status: 'Draft' }, 'STATUS')).toBe('Draft');
	});

	it('matches a lower-case frontmatter key against a title-case rule field', () => {
		expect(matchFrontmatter({ status: 'Draft' }, makeRule({ field: 'Status' }))?.id).toBe('rule');
	});

	it('matches a title-case frontmatter key against a lower-case rule field', () => {
		expect(matchFrontmatter({ Status: 'Draft' }, makeRule({ field: 'status' }))?.id).toBe('rule');
	});

	it('matches an upper-case rule field against a mixed-case frontmatter key', () => {
		expect(matchFrontmatter({ StAtUs: 'Draft' }, makeRule({ field: 'STATUS' }))?.id).toBe('rule');
	});

	it('uses the first configured matching rule in the canonical matcher', () => {
		const first = makeRule({ id: 'first', color: 'red' });
		const second = makeRule({ id: 'second', color: 'blue' });
		expect(findMatchingMetadataRule([first, second], 'status', 'Draft')?.id).toBe('first');
		expect(findMatchingMetadataRule([second, first], 'status', 'Draft')?.id).toBe('second');
	});

	it('uses the first configured matching rule for File Explorer frontmatter', () => {
		const first = makeRule({ id: 'first', color: 'red' });
		const second = makeRule({ id: 'second', color: 'blue' });
		expect(matchFrontmatter({ status: 'Draft' }, [first, second])?.id).toBe('first');
		expect(matchFrontmatter({ status: 'Draft' }, [second, first])?.id).toBe('second');
	});

	it('keeps first-match precedence when resolving all frontmatter fields', () => {
		const first = makeRule({ id: 'first', field: 'Status', color: 'red' });
		const second = makeRule({ id: 'second', field: 'Status', color: 'blue' });
		expect(findFirstMatchingMetadataRule(
			[first, second],
			(field) => getMetadataPropertyValue({ status: 'Draft' }, field),
		)?.id).toBe('first');
	});

	it('uses the first configured duplicate rule for the Properties renderer', () => {
		const first = makeRule({ id: 'first', field: 'Status', color: 'red' });
		const second = makeRule({ id: 'second', field: 'status', color: 'blue' });
		expect(getFirstMatchingMetadataPropertyRules([first, second], { STATUS: 'Draft' }))
			.toEqual([first]);
		expect(getFirstMatchingMetadataPropertyRules([second, first], { STATUS: 'Draft' }))
			.toEqual([second]);
	});
});
