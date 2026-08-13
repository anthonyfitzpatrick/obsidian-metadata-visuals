export class TFile {
	path = '';
	extension = 'md';
	basename = '';
	parent: TFolder | null = null;
}

export class TFolder {
	path = '';
	name = '';
	parent: TFolder | null = null;
}

/** Minimal runtime substitute for the public property-ID parser used by adapter tests. */
export function parsePropertyId(propertyId: string): { type: string; name: string } {
	const match = /^(note|file)\.(.+)$/u.exec(propertyId);
	if (!match) {
		throw new Error('Invalid property ID');
	}

	return {
		type: match[1] ?? '',
		name: match[2] ?? '',
	};
}

export function setIcon(): void {}
