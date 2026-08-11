/**
 * Shared value normalisation and comparison for Metadata Visuals rules.
 *
 * Keeping these operations in one small module prevents the Properties panel
 * and other presentation integrations from gradually accepting different
 * frontmatter values for the same rule.
 */
export function normalizeMetadataRuleValue(value: string): string {
	return value
		.replace(/^[\s🔴🟠🟢🟡🔵🟣⚫⚪🟤]+/u, '')
		.trim();
}

/** Normalises metadata field names for comparisons with Obsidian property DOM. */
export function normalizeMetadataRuleField(value: string): string {
	return value.trim().toLowerCase();
}

/** Compares metadata field names using the Properties renderer's semantics. */
export function metadataRuleFieldsMatch(left: string, right: string): boolean {
	return normalizeMetadataRuleField(left) === normalizeMetadataRuleField(right);
}

/** Compares a frontmatter-like scalar or list with one configured rule value. */
export function metadataRuleValueMatches(actualValue: unknown, expectedValue: string): boolean {
	if (Array.isArray(actualValue)) {
		return actualValue.some((value) => metadataRuleValueMatches(value, expectedValue));
	}

	if (
		actualValue === null
		|| actualValue === undefined
		|| (
			typeof actualValue !== 'string'
			&& typeof actualValue !== 'number'
			&& typeof actualValue !== 'boolean'
		)
	) {
		return false;
	}

	return normalizeMetadataRuleValue(String(actualValue))
		=== normalizeMetadataRuleValue(expectedValue);
}
