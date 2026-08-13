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

/**
 * Returns the canonical identity used when comparing metadata property keys.
 *
 * This is deliberately separate from stored and displayed field names. Rules,
 * frontmatter, and Bases property IDs may use different casing for the same
 * Obsidian property, but Metadata Visuals must never rewrite that original key.
 */
export function normalizeMetadataPropertyKey(value: string): string {
	return value.trim().toLowerCase();
}

/** Backwards-compatible name for callers that compare configured rule fields. */
export const normalizeMetadataRuleField = normalizeMetadataPropertyKey;

/** Compares metadata field names using the Properties renderer's semantics. */
export function metadataRuleFieldsMatch(left: string, right: string): boolean {
	return normalizeMetadataPropertyKey(left) === normalizeMetadataPropertyKey(right);
}

/**
 * Reads one frontmatter property by its canonical, case-insensitive identity.
 *
 * The returned value keeps the original frontmatter key intact. If manually
 * authored YAML contains duplicate keys that differ only by casing, the first
 * key exposed by Obsidian's parsed frontmatter remains authoritative.
 */
export function getMetadataPropertyValue(
	frontmatter: Record<string, unknown> | null | undefined,
	field: string,
): unknown {
	if (!frontmatter) {
		return undefined;
	}

	for (const [propertyKey, value] of Object.entries(frontmatter)) {
		if (metadataRuleFieldsMatch(propertyKey, field)) {
			return value;
		}
	}

	return undefined;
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
