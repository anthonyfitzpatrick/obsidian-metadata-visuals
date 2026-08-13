import { describe, expect, it } from 'vitest';

import { BasesDomAdapter } from '../src/integrations/bases/bases-dom-adapter';
import {
	metadataRuleFieldsMatch,
	metadataRuleValueMatches,
} from '../src/services/metadata-rule-values';
import { makeCardProperty, makeTableProperty } from './bases-fixtures';

const adapter = new BasesDomAdapter();

describe('Bases property identity', () => {
	it('resolves note.Status to Status', () => {
		expect(adapter.resolvePropertyTarget(makeTableProperty('note.Status', 'Draft'))?.field).toBe('Status');
	});

	it('resolves note.Stage to Stage', () => {
		expect(adapter.resolvePropertyTarget(makeTableProperty('note.Stage', 'Draft'))?.field).toBe('Stage');
	});

	it('resolves hyphenated note property names', () => {
		expect(adapter.resolvePropertyTarget(makeTableProperty('note.publication-state', 'Draft'))?.field)
			.toBe('publication-state');
	});

	it('rejects file properties', () => {
		expect(adapter.resolvePropertyTarget(makeTableProperty('file.name', 'Draft'))).toBeNull();
	});

	it('rejects containers without a property ID', () => {
		const container = makeTableProperty('note.Status', 'Draft');
		container.removeAttribute('data-property');
		expect(adapter.resolvePropertyTarget(container)).toBeNull();
	});

	it('rejects invalid property IDs safely', () => {
		expect(adapter.resolvePropertyTarget(makeTableProperty('invalid', 'Draft'))).toBeNull();
	});

	it('rejects empty note field names', () => {
		expect(adapter.resolvePropertyTarget(makeTableProperty('note. ', 'Draft'))).toBeNull();
	});
});

describe('Bases Table scalar extraction', () => {
	it('accepts plain scalar text', () => {
		const target = adapter.resolvePropertyTarget(makeTableProperty('note.Status', 'Draft'));
		expect(target?.valueEl.className).toBe('bases-metadata-value metadata-property-value');
	});

	it('accepts one matching link text element', () => {
		const target = adapter.resolvePropertyTarget(makeTableProperty(
			'note.Status',
			'<a><span class="data-link-text">Draft</span></a>',
		));
		expect(target?.valueEl.className).toBe('data-link-text');
	});

	it('rejects empty values', () => {
		expect(adapter.resolvePropertyTarget(makeTableProperty('note.Status', ''))).toBeNull();
	});

	it('rejects editor controls', () => {
		expect(adapter.resolvePropertyTarget(makeTableProperty('note.Status', '<input value="Draft">'))).toBeNull();
	});

	it('rejects multiple direct child elements', () => {
		expect(adapter.resolvePropertyTarget(makeTableProperty('note.Status', '<span>Draft</span><span>Review</span>')))
			.toBeNull();
	});

	it('rejects unrelated nested structures', () => {
		expect(adapter.resolvePropertyTarget(makeTableProperty('note.Status', '<span><strong>Draft</strong></span>')))
			.toBeNull();
	});

	it('accepts exactly one supported multi-select pill label', () => {
		const target = adapter.resolvePropertyTarget(makeTableProperty(
			'note.Status',
			'<span class="multi-select-pill"><span class="multi-select-pill-content">Draft</span></span>',
		));
		expect(target?.valueEl.className).toBe('multi-select-pill-content');
	});

	it('rejects multiple multi-select pills', () => {
		expect(adapter.resolvePropertyTarget(makeTableProperty(
			'note.Status',
			'<span class="multi-select-pill"><span class="multi-select-pill-content">Draft</span></span><span class="multi-select-pill"><span class="multi-select-pill-content">Review</span></span>',
		))).toBeNull();
	});
});

describe('Bases Card scalar extraction', () => {
	it('accepts a plain scalar value', () => {
		const target = adapter.resolvePropertyTarget(makeCardProperty('note.Status', 'Draft'));
		expect(target?.valueEl.className).toBe('bases-cards-line bases-rendered-value');
	});

	it('rejects an empty Card value', () => {
		expect(adapter.resolvePropertyTarget(makeCardProperty('note.Status', ''))).toBeNull();
	});

	it('rejects Card controls', () => {
		expect(adapter.resolvePropertyTarget(makeCardProperty('note.Status', '<button>Draft</button>'))).toBeNull();
	});

	it('accepts a simple Card link', () => {
		const target = adapter.resolvePropertyTarget(makeCardProperty(
			'note.Status',
			'<a><span class="data-link-text">Draft</span></a>',
		));
		expect(target?.valueEl.className).toBe('data-link-text');
	});

	it('rejects ambiguous Card children', () => {
		expect(adapter.resolvePropertyTarget(makeCardProperty('note.Status', '<span>Draft</span><span>Review</span>')))
			.toBeNull();
	});

	it('accepts exactly one native value-list element', () => {
		const target = adapter.resolvePropertyTarget(makeCardProperty(
			'note.Status',
			'<span class="value-list-container"><span class="value-list-element">Draft</span></span>',
		));
		expect(target?.valueEl.textContent).toBe('Draft');
	});

	it('uses the value-list leaf rather than the wrapper or container', () => {
		const target = adapter.resolvePropertyTarget(makeCardProperty(
			'note.Status',
			'<span class="value-list-container"><span class="value-list-element">Draft</span></span>',
		));
		expect(target?.valueEl.className).toBe('value-list-element');
	});

	it('rejects multiple value-list containers', () => {
		expect(adapter.resolvePropertyTarget(makeCardProperty(
			'note.Status',
			'<span class="value-list-container"><span class="value-list-element">Draft</span></span><span class="value-list-container"><span class="value-list-element">Review</span></span>',
		))).toBeNull();
	});

	it('rejects a list container with a wrapper sibling', () => {
		expect(adapter.resolvePropertyTarget(makeCardProperty(
			'note.Status',
			'<span class="value-list-container"><span class="value-list-element">Draft</span></span><span>extra</span>',
		))).toBeNull();
	});

	it('rejects multiple direct list children', () => {
		expect(adapter.resolvePropertyTarget(makeCardProperty(
			'note.Status',
			'<span class="value-list-container"><span class="value-list-element">Draft</span><span>extra</span></span>',
		))).toBeNull();
	});

	it('rejects multiple value-list elements', () => {
		expect(adapter.resolvePropertyTarget(makeCardProperty(
			'note.Status',
			'<span class="value-list-container"><span class="value-list-element">Draft</span><span class="value-list-element">Review</span></span>',
		))).toBeNull();
	});

	it('rejects nested value-list elements', () => {
		expect(adapter.resolvePropertyTarget(makeCardProperty(
			'note.Status',
			'<span class="value-list-container"><span class="value-list-element"><span class="value-list-element">Draft</span></span></span>',
		))).toBeNull();
	});

	it('rejects controls inside a list structure', () => {
		expect(adapter.resolvePropertyTarget(makeCardProperty(
			'note.Status',
			'<span class="value-list-container"><span class="value-list-element">Draft</span><button>remove</button></span>',
		))).toBeNull();
	});

	it('rejects an empty list value', () => {
		expect(adapter.resolvePropertyTarget(makeCardProperty(
			'note.Status',
			'<span class="value-list-container"><span class="value-list-element"></span></span>',
		))).toBeNull();
	});

	it('rejects wrapper, container, and leaf text mismatches', () => {
		expect(adapter.resolvePropertyTarget(makeCardProperty(
			'note.Status',
			'prefix<span class="value-list-container"><span class="value-list-element">Draft</span></span>',
		))).toBeNull();
	});

	it('rejects a similar list shape outside the supported Card path', () => {
		expect(adapter.resolvePropertyTarget(makeTableProperty(
			'note.Status',
			'<span class="value-list-container"><span class="value-list-element">Draft</span></span>',
		))).toBeNull();
	});
});

describe('Bases List safeguard and field/value isolation', () => {
	it('ignores List-like DOM without supported property containers', () => {
		const root = document.createElement('div');
		root.innerHTML = '<div class="bases-list-item">Draft</div>';
		expect(adapter.getPropertyContainers(root)).toHaveLength(0);
	});

	it('does not resolve visible Draft text without property identity', () => {
		const root = document.createElement('div');
		root.textContent = 'Draft';
		expect(adapter.getPropertyContainers(root)).toHaveLength(0);
	});

	it('resolves repeated Draft values independently by property field', () => {
		const root = document.createElement('div');
		root.append(
			makeTableProperty('note.Status', 'Draft'),
			makeTableProperty('note.Stage', 'Draft'),
			makeTableProperty('note.publication-state', 'Draft'),
		);

		const fields = adapter.getPropertyContainers(root)
			.map((container) => adapter.resolvePropertyTarget(container)?.field);
		expect(fields).toEqual(['Status', 'Stage', 'publication-state']);
	});

	it('matches repeated values using the corresponding field and value', () => {
		const rules = [
			{ field: 'Status', value: 'Draft', color: 'red' },
			{ field: 'Stage', value: 'Draft', color: 'blue' },
			{ field: 'publication-state', value: 'Draft', color: 'purple' },
		];
		const target = adapter.resolvePropertyTarget(makeTableProperty('note.Stage', 'Draft'));
		const rule = rules.find((candidate) => target
			&& metadataRuleFieldsMatch(candidate.field, target.field)
			&& metadataRuleValueMatches(target.valueEl.textContent, candidate.value));
		expect(rule?.color).toBe('blue');
	});
});
