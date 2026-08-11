/**
 * Controls where a rule may be applied.
 *
 * Notes means the rule can decorate markdown file rows. Folders means the rule
 * can be used by smart folder inheritance. Both allows the same configured
 * visual rule to be reused for notes and inherited folder status.
 */
export type MetadataVisualRuleTarget = 'notes' | 'folders' | 'both';

/**
 * One visual rule that maps a frontmatter field/value pair to File Explorer UI.
 *
 * field and value are the matching inputs, icon and color describe the visual
 * label, colourFilename controls whether the note/folder name text is coloured,
 * showIcon controls whether the icon is rendered, and target limits whether
 * the rule applies to notes, folders, or both.
 */
export interface MetadataVisualRule {
	id: string;
	field: string;
	value: string;
	icon: string;
	color: string;
	colourFilename: boolean;
	showIcon: boolean;
	target: MetadataVisualRuleTarget;
}

/**
 * Persisted plugin settings.
 *
 * smartFolders stores folder paths enabled from the File Explorer context menu.
 * smartFolderFields is retained only to migrate settings written by earlier
 * versions. fileExplorerField is the one metadata field group allowed to control
 * File Explorer icons/name colour, and colourEnabledFolders controls whether
 * that selected field also colours enabled folders. allowedValues stores this
 * plugin's own per-field value vocabulary so Metadata Visuals does not depend
 * on Metadata Menu or on values already present in note frontmatter.
 * colourMetadata controls whether all matching rule groups colour visible values
 * in the note Properties panel, while colourBases applies those same property
 * rules to supported native Bases table/card values. collapsedRuleGroups stores
 * the settings UI disclosure state by metadata field.
 */
export interface MetadataVisualsSettings {
	rules: MetadataVisualRule[];
	smartFolders: string[];
	smartFolderFields: string[];
	allowedValues: Record<string, string[]>;
	colourMetadata: boolean;
	colourBases: boolean;
	colourEnabledFolders: boolean;
	fileExplorerField: string;
	collapsedRuleGroups: string[];
}

/**
 * Empty settings used for first load and as a migration base.
 */
export const DEFAULT_SETTINGS: MetadataVisualsSettings = {
	rules: [],
	smartFolders: [],
	smartFolderFields: [],
	allowedValues: {},
	colourMetadata: true,
	colourBases: true,
	colourEnabledFolders: false,
	fileExplorerField: '',
	collapsedRuleGroups: [],
};

/**
 * Creates a new row for a user-created rule group with safe visual fallbacks.
 *
 * Metadata Visuals never creates rule groups automatically. These values are
 * used only after the user explicitly creates a group from a selected metadata
 * field, so the resulting rows are visible and editable in the settings table.
 */
export const createDefaultRule = (): MetadataVisualRule => ({
	id: crypto.randomUUID(),
	field: '',
	value: '',
	icon: 'tag',
	color: '#8a5cf6',
	colourFilename: true,
	showIcon: true,
	target: 'both',
});
