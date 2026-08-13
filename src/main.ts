import {
	Menu,
	Notice,
	Plugin,
	TAbstractFile,
	TFile,
	TFolder,
	parseYaml,
	stringifyYaml,
} from 'obsidian';

import type { MenuItem } from 'obsidian';

import { FileExplorerIconRenderer } from './services/file-explorer-icon-renderer';
import { BasesPropertiesRenderer } from './integrations/bases/bases-properties-renderer';
import { MetadataPropertiesRenderer } from './services/metadata-properties-renderer';
import { MetadataRuleMatcher } from './services/metadata-rule-matcher';
import {
	metadataRuleFieldsMatch,
	normalizeMetadataPropertyKey,
} from './services/metadata-rule-values';
import { MetadataVisualsSettingsTab } from './settings-tab';
import {
	DEFAULT_SETTINGS,
	MetadataVisualRule,
	MetadataVisualRuleTarget,
	MetadataVisualsSettings,
} from './types';

interface BulkUpdateValue {
	value: string;
	icon: string;
}

/**
 * Main Obsidian plugin entry point.
 *
 * This class owns the durable plugin settings, wires together the matcher,
 * renderer, and settings tab, and registers every Obsidian event that can
 * affect File Explorer labels. The actual matching and DOM rendering are kept
 * in separate services so this file stays focused on lifecycle, persistence,
 * context menu actions, and bulk metadata writes.
 */
export default class MetadataVisualsPlugin extends Plugin {
	settings: MetadataVisualsSettings = DEFAULT_SETTINGS;
	private matcher!: MetadataRuleMatcher;
	private explorerIcons!: FileExplorerIconRenderer;
	private metadataProperties!: MetadataPropertiesRenderer;
	private basesProperties!: BasesPropertiesRenderer;
	private metadataMenuSyncInProgress = false;

	/**
	 * Loads settings, constructs the collaborating services, and subscribes to
	 * vault/workspace events that should refresh labels.
	 *
	 * Notes refresh when metadata changes. Smart folders refresh when metadata,
	 * file structure, or File Explorer layout changes because their visual state
	 * is calculated from descendant note metadata rather than from a folder note.
	 */
	async onload(): Promise<void> {
		await this.loadSettings();

		this.ensureFileExplorerField();

		this.matcher = new MetadataRuleMatcher(this.app, () => this.getFileExplorerRules());
		this.explorerIcons = new FileExplorerIconRenderer(
			this.app,
			this.matcher,
			() => this.getFileExplorerRules(),
			() => this.settings.smartFolders,
			() => this.getEnabledSmartFolderFields(),
		);
		this.metadataProperties = new MetadataPropertiesRenderer(
			this.app,
			() => this.settings.rules,
			() => this.settings.colourMetadata,
		);
		this.basesProperties = new BasesPropertiesRenderer(
			this.app,
			() => this.settings.rules,
			() => this.settings.colourBases,
		);

		// Metadata Menu stores Select-field choices outside Obsidian's metadata
		// cache. Read them before context menus can be opened, then keep the local
		// vocabulary current while that optional source is installed.
		await this.syncMetadataMenuValues();
		this.registerInterval(window.setInterval(() => {
			void this.syncMetadataMenuValues();
		}, 2_000));

		this.addSettingTab(new MetadataVisualsSettingsTab(this.app, this));

		this.registerEvent(
			this.app.metadataCache.on('changed', (file) => {
				this.refreshFile(file);
				this.explorerIcons.scheduleRefreshAll();
				this.metadataProperties.scheduleRefresh();
				this.basesProperties.refresh();
			}),
		);

		this.registerEvent(
			this.app.vault.on('rename', (file, oldPath) => {
				if (file instanceof TFile) {
					this.explorerIcons.clearPath(oldPath);
					this.refreshFile(file);
					this.explorerIcons.scheduleRefreshAll();
				} else if (file instanceof TFolder) {
					this.renameSmartFolder(oldPath, file.path);
					this.explorerIcons.scheduleRefreshAll();
				}
			}),
		);

		this.registerEvent(
			this.app.vault.on('delete', (file) => {
				if (file instanceof TFile) {
					this.explorerIcons.clearPath(file.path);
					this.explorerIcons.scheduleRefreshAll();
				} else if (file instanceof TFolder) {
					this.removeSmartFolder(file.path);
					this.explorerIcons.clearPath(file.path);
					this.explorerIcons.scheduleRefreshAll();
				}
			}),
		);

		this.registerEvent(
			this.app.vault.on('create', () => {
				this.explorerIcons.scheduleRefreshAll();
			}),
		);

		this.registerEvent(
			this.app.workspace.on('file-menu', (menu, file) => {
				this.addMetadataVisualsMenuItem(menu, [file], file);
			}),
		);

		this.registerEvent(
			this.app.workspace.on('files-menu', (menu, files) => {
				this.addMetadataVisualsMenuItem(menu, files);
			}),
		);

		this.registerEvent(
			this.app.workspace.on('layout-change', () => {
				this.explorerIcons.scheduleRefreshAll();
				this.metadataProperties.scheduleRefresh();
				this.basesProperties.refresh();
			}),
		);

		this.registerEvent(
			this.app.workspace.on('file-open', () => {
				this.metadataProperties.scheduleRefresh();
			}),
		);

		this.app.workspace.onLayoutReady(() => {
			this.explorerIcons.start();
			this.metadataProperties.start();
			this.basesProperties.start();
			this.explorerIcons.scheduleRefreshAll();
			this.metadataProperties.scheduleRefresh();
			this.basesProperties.refresh();
		});
	}

	/**
	 * Removes all DOM decorations installed by the renderer before Obsidian
	 * unloads the plugin. This prevents stale icons or inline filename colours
	 * from remaining in the File Explorer after the plugin is disabled.
	 */
	onunload(): void {
		this.explorerIcons?.clearAll();
		this.metadataProperties?.stop();
		this.basesProperties?.stop();
	}

	/**
	 * Reads persisted JSON data and migrates it into the current settings shape.
	 *
	 * The spread with DEFAULT_SETTINGS is deliberately retained even though
	 * parseSettings already returns all current properties. It protects future
	 * additions by ensuring newly introduced settings always receive defaults
	 * when loading older plugin data.
	 */
	async loadSettings(): Promise<void> {
		const rawSettings: unknown = await this.loadData();
		const savedSettings = this.parseSettings(rawSettings);

		this.settings = {
			...DEFAULT_SETTINGS,
			...savedSettings,
			rules: savedSettings.rules,
			smartFolders: savedSettings.smartFolders,
			smartFolderFields: savedSettings.smartFolderFields,
			allowedValues: savedSettings.allowedValues,
			colourMetadata: savedSettings.colourMetadata,
			colourBases: savedSettings.colourBases,
			colourEnabledFolders: savedSettings.colourEnabledFolders,
			fileExplorerField: savedSettings.fileExplorerField,
			collapsedRuleGroups: savedSettings.collapsedRuleGroups,
		};

		if (!this.isRecord(rawSettings)) {
			await this.saveData(this.settings);
		}
	}

	/**
	 * Persists plugin settings and schedules a visual refresh.
	 *
	 * Saving settings can change matching rules, filename colour behaviour,
	 * smart-folder enablement, or folder inheritance fields, so the renderer is
	 * asked to recompute the File Explorer after the write completes.
	 */
	async saveSettings(): Promise<void> {
		this.ensureFileExplorerField();
		await this.saveData(this.settings);
		this.explorerIcons.scheduleRefreshAll();
		this.metadataProperties.scheduleRefresh();
		this.basesProperties.syncEnabledState();
	}

	/**
	 * Returns the one rule group allowed to affect File Explorer visuals.
	 *
	 * Metadata/property colouring still uses all rules. File Explorer icons,
	 * filename colour, and smart folder inheritance use only this selected
	 * group, which prevents multiple metadata fields from competing to colour
	 * the same note or folder row.
	 */
	private getFileExplorerRules(): MetadataVisualRule[] {
		this.ensureFileExplorerField();

		return this.settings.rules.filter((rule) => metadataRuleFieldsMatch(rule.field, this.settings.fileExplorerField));
	}

	/** Returns the selected File Explorer field when folder inheritance is enabled. */
	private getEnabledSmartFolderFields(): string[] {
		const field = this.settings.fileExplorerField;

		return this.settings.colourEnabledFolders && field ? [field] : [];
	}

	/**
	 * Ensures older settings always have one selected File Explorer field.
	 *
	 * If a saved selection is missing or points to a deleted rule group, Editing
	 * Status is preferred when present; otherwise the first available rule group
	 * becomes the selected File Explorer source.
	 */
	ensureFileExplorerField(): void {
		const fields = this.getRuleFields();

		if (fields.length === 0) {
			this.settings.fileExplorerField = '';
			return;
		}

		const selectedField = fields.find((field) => metadataRuleFieldsMatch(field, this.settings.fileExplorerField));
		if (selectedField) {
			this.settings.fileExplorerField = selectedField;
			return;
		}

		this.settings.fileExplorerField = fields[0] ?? '';
	}

	/**
	 * Returns rule group field names in settings order.
	 */
	private getRuleFields(): string[] {
		const fields: string[] = [];

		for (const rule of this.settings.rules) {
			const field = rule.field.trim();

			if (field && !fields.some((existingField) => metadataRuleFieldsMatch(existingField, field))) {
				fields.push(field);
			}
		}

		return fields;
	}

	/**
	 * Refreshes a single file row when Obsidian reports a file-level event.
	 *
	 * Non-markdown files cannot have Obsidian frontmatter metadata, so any
	 * decoration for that path is cleared instead of trying to match rules.
	 */
	private refreshFile(file: TFile): void {
		if (file.extension !== 'md') {
			this.explorerIcons.clearPath(file.path);
			return;
		}

		this.explorerIcons.refreshFile(file);
	}

	/**
	 * Converts unknown persisted plugin data into safe, current settings.
	 *
	 * This is the plugin's data migration layer. It ignores malformed rules,
	 * normalises old emoji-prefixed status defaults such as "🔴 To Do" into
	 * "To Do", and supplies default values for fields added after earlier releases:
	 * colourFilename defaults to true, showIcon defaults to true, and target
	 * defaults to "both". Smart-folder paths, legacy smart-folder field entries,
	 * and allowed value lists are preserved when present, but never created
	 * automatically. The File Explorer field, global folder enablement, and
	 * property-colouring toggles are migrated here as settings-level choices
	 * because they control how existing rules are interpreted rather than the
	 * rule rows themselves.
	 */
	private parseSettings(data: unknown): MetadataVisualsSettings {
		if (!this.isRecord(data) || !Array.isArray(data.rules)) {
			return {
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
		}

		const rules = data.rules
			.filter((rule) => this.isMetadataVisualRuleData(rule))
			.map((rule) => ({
				...rule,
				value: this.normalizeStatusValue(rule.value),
				colourFilename: typeof rule.colourFilename === 'boolean'
					? rule.colourFilename
					: true,
				showIcon: typeof rule.showIcon === 'boolean'
					? rule.showIcon
					: true,
				target: this.parseRuleTarget(rule.target),
			}));

		const smartFolderFields = Array.isArray(data.smartFolderFields)
			? data.smartFolderFields.filter((field): field is string => typeof field === 'string')
			: [];
		const fileExplorerField = this.parseFileExplorerField(data.fileExplorerField, rules);

		return {
			rules,
			smartFolders: Array.isArray(data.smartFolders)
				? data.smartFolders.filter((path): path is string => typeof path === 'string')
				: [],
			smartFolderFields,
			allowedValues: this.parseAllowedValues(data.allowedValues),
			colourMetadata: typeof data.colourMetadata === 'boolean'
				? data.colourMetadata
				: true,
			colourBases: typeof data.colourBases === 'boolean'
				? data.colourBases
				: true,
			colourEnabledFolders: typeof data.colourEnabledFolders === 'boolean'
				? data.colourEnabledFolders
				: smartFolderFields.some((field) => metadataRuleFieldsMatch(field, fileExplorerField)),
			fileExplorerField,
			collapsedRuleGroups: Array.isArray(data.collapsedRuleGroups)
				? data.collapsedRuleGroups.filter((field): field is string => typeof field === 'string')
				: [],
		};
	}

	/**
	 * Runtime guard for persisted rule objects.
	 *
	 * Obsidian plugin data is untyped JSON. This method accepts the required
	 * fields from all supported historical rule versions and lets parseSettings
	 * fill in optional fields that may be missing from older saved data.
	 */
	private isMetadataVisualRuleData(
		value: unknown,
	): value is Omit<MetadataVisualRule, 'colourFilename' | 'showIcon' | 'target'>
		& Partial<Pick<MetadataVisualRule, 'colourFilename' | 'showIcon' | 'target'>> {
		return this.isRecord(value)
			&& typeof value.id === 'string'
			&& typeof value.field === 'string'
			&& typeof value.value === 'string'
			&& typeof value.icon === 'string'
			&& typeof value.color === 'string';
	}

	/**
	 * Narrowing helper for unknown JSON-like values.
	 */
	private isRecord(value: unknown): value is Record<string, unknown> {
		return typeof value === 'object' && value !== null;
	}

	/**
	 * Normalises legacy visual status values into the raw metadata value used
	 * by current rules.
	 *
	 * Early defaults stored values like "🔴 To Do" directly in the rule value.
	 * Current rules store "To Do" and keep the visual shape/colour separately.
	 * Removing only leading whitespace and status-colour emoji keeps matching
	 * backwards compatible with notes that still contain emoji-prefixed values.
	 */
	private normalizeStatusValue(value: string): string {
		return value
			.replace(/^[\s🔴🟠🟢🟡🔵🟣⚫⚪🟤]+/u, '')
			.trim();
	}

	/**
	 * Safely parses a persisted target value.
	 *
	 * Unknown values fall back to "both" so older or manually edited data keeps
	 * producing visible labels instead of silently disabling a rule.
	 */
	private parseRuleTarget(value: unknown): MetadataVisualRuleTarget {
		if (value === 'notes' || value === 'folders' || value === 'both') {
			return value;
		}

		return 'both';
	}
	/**
	 * Migrates the single File Explorer source field.
	 *
	 * Older builds allowed every matching rule group to compete for File
	 * Explorer visuals. Public releases use exactly one selected field group so
	 * note and folder rows have predictable icon/name colour priority. The first
	 * rule group in settings order becomes the source when no valid saved
	 * selection exists.
	 */
	private parseFileExplorerField(
		value: unknown,
		rules: MetadataVisualRule[],
	): string {
		const fields: string[] = [];

		for (const rule of rules) {
			const field = rule.field.trim();
			if (field && !fields.some((existingField) => metadataRuleFieldsMatch(existingField, field))) {
				fields.push(field);
			}
		}

		if (typeof value === 'string') {
			const selectedField = fields.find((field) => metadataRuleFieldsMatch(field, value));
			if (selectedField) {
				return selectedField;
			}
		}

		return fields[0] ?? '';
	}

	/**
	 * Migrates persisted per-field allowed value lists.
	 *
	 * Values are normalised and deduplicated during load so the settings UI can
	 * trust this plugin-owned vocabulary. No values are created here; the map
	 * only preserves lists that already exist in saved data.
	 */
	private parseAllowedValues(
		value: unknown,
	): Record<string, string[]> {
		const allowedValues: Record<string, string[]> = {};

		if (this.isRecord(value)) {
			for (const [field, values] of Object.entries(value)) {
				if (!Array.isArray(values)) {
					continue;
				}

				allowedValues[field] = this.sortMetadataValues(
					Array.from(new Set(
						values
							.filter((allowedValue): allowedValue is string => typeof allowedValue === 'string')
							.map((allowedValue) => this.normalizeStatusValue(allowedValue))
							.filter((allowedValue) => allowedValue !== ''),
					)),
				);
			}
		}
		return allowedValues;
	}

	/**
	 * Keeps workflow values in their natural order and sorts all other values
	 * alphabetically. This mirrors the settings UI ordering.
	 */
	private sortMetadataValues(values: string[]): string[] {
		const workflowValueOrder = ['To Do', 'In Progress', 'Done'];

		return values.sort((a, b) => {
			const workflowIndexA = workflowValueOrder.indexOf(a);
			const workflowIndexB = workflowValueOrder.indexOf(b);
			const hasWorkflowA = workflowIndexA >= 0;
			const hasWorkflowB = workflowIndexB >= 0;

			if (hasWorkflowA && hasWorkflowB) {
				return workflowIndexA - workflowIndexB;
			}

			if (hasWorkflowA) {
				return -1;
			}

			if (hasWorkflowB) {
				return 1;
			}

			return a.localeCompare(b);
		});
	}

	/**
	 * Adds the top-level "Metadata Visuals" context-menu item for File Explorer
	 * single-item and multi-item menus.
	 *
	 * Folder right-clicks include the smart-folder enable/disable action.
	 * Every note/folder selection also receives bulk metadata update submenus
	 * generated from the current rule list.
	 */
	private addMetadataVisualsMenuItem(
		menu: Menu,
		files: TAbstractFile[],
		clickedFile?: TAbstractFile,
	): void {
		menu.addItem((item) => {
			item
				.setTitle('Metadata visuals')
				.setIcon('tags');

			const submenu = this.getSubmenu(item);

			if (submenu) {
				if (clickedFile instanceof TFolder) {
					this.addSmartFolderAction(submenu, clickedFile);
				}

				this.addBulkUpdateActions(submenu, files);
			}
		});
	}

	/**
	 * Adds the folder-specific smart folder toggle action.
	 *
	 * The folder path remains stored internally in settings.smartFolders. The
	 * global settings control whether the selected File Explorer field participates
	 * in inheritance, while this context-menu action controls which folder paths
	 * are enabled.
	 */
	private addSmartFolderAction(
		menu: Menu,
		folder: TFolder,
	): void {
		const enabled = this.settings.smartFolders.includes(folder.path);

		menu.addItem((item) => {
			item
				.setTitle(enabled ? 'Disable smart folder rule' : 'Enable smart folder rule')
				.setIcon(enabled ? 'folder-x' : 'folder-check')
				.onClick(async () => {
					if (enabled) {
						this.removeSmartFolder(folder.path);
						this.explorerIcons.clearPath(folder.path);
					} else {
						this.addSmartFolder(folder.path);
					}

					await this.saveSettings();
					this.explorerIcons.scheduleRefreshAll();
				});
		});
	}

	/**
	 * Adds bulk metadata update submenus based on configured rule groups.
	 *
	 * For a field such as Editing Status, the menu becomes:
	 * Metadata Visuals > Apply Editing Status > To Do / In Progress / Done.
	 * Values are taken from visual rules and the field's configured value list.
	 * This keeps a Select list's newly added choices available for bulk updates
	 * even before the user assigns those choices a custom visual rule.
	 */
	private addBulkUpdateActions(menu: Menu, files: TAbstractFile[]): void {
		const ruleGroups = this.getBulkUpdateRuleGroups();

		for (const [field, values] of ruleGroups) {
			menu.addItem((item) => {
				item
					.setTitle(`Apply ${field}`)
					.setIcon('list-checks');

				const submenu = this.getSubmenu(item);

				if (!submenu) {
					return;
				}

				for (const value of values) {
					submenu.addItem((valueItem) => {
						valueItem
							.setTitle(value.value)
							.setIcon(value.icon)
							.onClick(async () => {
								await this.applyBulkMetadataValue(files, field, value.value);
							});
					});
				}
			});
		}
	}

	/**
	 * Groups current rules by metadata field for the bulk update menu.
	 *
	 * Empty placeholder rules are skipped, and duplicate values within the same
	 * field are collapsed so the user does not see repeated menu actions. Values
	 * imported from a Select list are appended with a neutral icon unless a
	 * visual rule already supplies their icon.
	 */
	private getBulkUpdateRuleGroups(): Map<string, BulkUpdateValue[]> {
		const groups = new Map<string, BulkUpdateValue[]>();

		for (const rule of this.settings.rules) {
			const field = rule.field.trim();
			const value = rule.value.trim();

			if (!field || !value) {
				continue;
			}

			const existingGroup = Array.from(groups.entries())
				.find(([existingField]) => metadataRuleFieldsMatch(existingField, field));
			const groupField = existingGroup?.[0] ?? field;
			const values = existingGroup?.[1] ?? [];

			if (!values.some((existingValue) => existingValue.value === value)) {
				values.push({ value, icon: rule.icon });
			}

			groups.set(groupField, values);
		}

		for (const [field, configuredValues] of Object.entries(this.settings.allowedValues)) {
			const existingGroup = Array.from(groups.entries())
				.find(([existingField]) => metadataRuleFieldsMatch(existingField, field));

			// A value list only becomes a bulk-update source after the field has a
			// visual rule group. This retains the existing opt-in behaviour.
			if (!existingGroup) {
				continue;
			}
			const [groupField, values] = existingGroup;

			const configuredValueSet = new Set<string>();
			const configuredMenuValues: BulkUpdateValue[] = [];

			for (const configuredValue of configuredValues) {
				const value = configuredValue.trim();

				if (!value || configuredValueSet.has(value)) {
					continue;
				}

				configuredValueSet.add(value);
				configuredMenuValues.push(
					values.find((existingValue) => existingValue.value === value)
						?? { value, icon: 'tag' },
				);
			}

			// The Select definition is the user-facing source of truth for order.
			// Retain rule-only values after it so legacy/manual rules remain usable.
			groups.set(groupField, [
				...configuredMenuValues,
				...values.filter((existingValue) => !configuredValueSet.has(existingValue.value)),
			]);
		}

		return groups;
	}

	/**
	 * Refreshes the optional Metadata Menu Select-field vocabulary. Its data file
	 * is outside the vault event stream, so a short registered interval is used
	 * while the plugin is running. The imported values remain available if the
	 * source plugin is later removed.
	 */
	private async syncMetadataMenuValues(): Promise<void> {
		if (this.metadataMenuSyncInProgress) {
			return;
		}

		this.metadataMenuSyncInProgress = true;

		try {
			const definitionsPath = `${this.app.vault.configDir}/plugins/metadata-menu/data.json`;

			if (!await this.app.vault.adapter.exists(definitionsPath)) {
				return;
			}

			const definitions = this.parseMetadataMenuValues(
				JSON.parse(await this.app.vault.adapter.read(definitionsPath)) as unknown,
			);
			let changed = false;

			for (const [field, importedValues] of definitions) {
				const storedField = Object.keys(this.settings.allowedValues)
					.find((existingField) => metadataRuleFieldsMatch(existingField, field)) ?? field;
				const existingValues = this.settings.allowedValues[storedField] ?? [];
				// Keep Metadata Menu's current order authoritative, but retain values
				// previously imported from a definition that no longer contains them.
				const mergedValues = Array.from(new Set([
					...importedValues,
					...existingValues,
				]));

				if (existingValues.join('\u0000') !== mergedValues.join('\u0000')) {
					this.settings.allowedValues[storedField] = mergedValues;
					changed = true;
				}
			}

			if (changed) {
				await this.saveSettings();
			}
		} catch (error) {
			console.warn('Metadata Visuals: unable to read Metadata Menu field definitions.', error);
		} finally {
			this.metadataMenuSyncInProgress = false;
		}
	}

	/** Extracts non-empty Select choices from Metadata Menu's persisted data. */
	private parseMetadataMenuValues(data: unknown): Map<string, string[]> {
		const definitions = new Map<string, string[]>();

		if (!this.isRecord(data) || !Array.isArray(data.presetFields)) {
			return definitions;
		}

		for (const presetField of data.presetFields) {
			if (!this.isRecord(presetField) || typeof presetField.name !== 'string'
				|| !this.isRecord(presetField.options)) {
				continue;
			}

			const field = presetField.name.trim();
			const valuesList = presetField.options.valuesList;
			const values = Array.isArray(valuesList)
				? valuesList
				: this.isRecord(valuesList)
					? Object.entries(valuesList)
						.sort(([keyA], [keyB]) => Number(keyA) - Number(keyB))
						.map(([, value]) => value)
					: [];
			const normalizedValues = values
				.filter((value): value is string => typeof value === 'string')
				.map((value) => this.normalizeStatusValue(value))
				.filter((value) => value !== '');

			if (field && normalizedValues.length > 0) {
				definitions.set(field, Array.from(new Set(normalizedValues)));
			}
		}

		return definitions;
	}

	/**
	 * Applies a selected rule value to every markdown note represented by a
	 * File Explorer selection.
	 *
	 * Selected folders expand to all descendant markdown notes. A Map keyed by
	 * path deduplicates overlapping folder selections so each note is written at
	 * most once. After writing, changed note rows are refreshed immediately and a
	 * full refresh is scheduled so smart folders can recalculate from metadata.
	 */
	private async applyBulkMetadataValue(
		files: TAbstractFile[],
		field: string,
		value: string,
	): Promise<void> {
		const markdownFiles = this.getMarkdownFilesFromSelection(files);

		try {
			for (const file of markdownFiles) {
				await this.updateFrontmatterValue(file, field, value);
				this.refreshFile(file);
			}

			this.explorerIcons.scheduleRefreshAll();
		} catch (error) {
			console.error('Metadata Visuals: failed to update metadata.', error);
			new Notice('Metadata visuals: failed to update metadata.');
		}
	}

	/**
	 * Reads, updates, and writes a markdown note's frontmatter.
	 *
	 * This intentionally uses Vault.read and Vault.modify instead of
	 * FileManager.processFrontMatter because the plugin keeps minAppVersion at
	 * 1.0.0. The newer helper is convenient, but the linter correctly rejects it
	 * for that advertised compatibility range.
	 */
	private async updateFrontmatterValue(
		file: TFile,
		field: string,
		value: string,
	): Promise<void> {
		const content = await this.app.vault.read(file);
		const updatedContent = this.setFrontmatterValue(content, field, value);

		if (updatedContent !== content) {
			await this.app.vault.modify(file, updatedContent);
		}
	}

	/**
	 * Returns markdown content with one frontmatter property updated.
	 *
	 * Existing frontmatter is parsed and re-stringified so unrelated fields are
	 * preserved as data. If the note has no frontmatter block, a new block is
	 * created at the top of the file.
	 */
	private setFrontmatterValue(content: string, field: string, value: string): string {
		const frontmatterInfo = this.getFrontmatterInfo(content);
		const frontmatter = frontmatterInfo
			? this.parseFrontmatter(frontmatterInfo.yaml)
			: {};

		const existingKey = Object.keys(frontmatter)
			.find((propertyKey) => normalizeMetadataPropertyKey(propertyKey) === normalizeMetadataPropertyKey(field));
		frontmatter[existingKey ?? field] = value;

		const yaml = stringifyYaml(frontmatter);
		const normalizedYaml = yaml.endsWith('\n') ? yaml : `${yaml}\n`;
		const frontmatterBlock = `---\n${normalizedYaml}---\n`;

		if (!frontmatterInfo) {
			return `${frontmatterBlock}${content}`;
		}

		return `${frontmatterBlock}${content.slice(frontmatterInfo.contentStart)}`;
	}

	/**
	 * Locates the leading YAML frontmatter block in a markdown file.
	 *
	 * Only a block at the very start of the file counts as frontmatter. The
	 * returned contentStart offset points to the first byte after the closing
	 * fence, allowing setFrontmatterValue to replace the whole block cleanly.
	 */
	private getFrontmatterInfo(content: string): { yaml: string; contentStart: number } | null {
		const openingFence = content.startsWith('---\r\n') ? '---\r\n' : '---\n';

		if (!content.startsWith(openingFence)) {
			return null;
		}

		const rest = content.slice(openingFence.length);
		const closingFenceMatch = rest.match(/(^|\r?\n)---[ \t]*(?:\r?\n|$)/);

		if (!closingFenceMatch || closingFenceMatch.index === undefined) {
			return null;
		}

		return {
			yaml: rest.slice(0, closingFenceMatch.index),
			contentStart: openingFence.length + closingFenceMatch.index + closingFenceMatch[0].length,
		};
	}

	/**
	 * Parses YAML into an object suitable for frontmatter mutation.
	 *
	 * Invalid or non-object YAML is treated as empty frontmatter. Obsidian's
	 * parseYaml helper is used so parsing behaviour matches the host app.
	 */
	private parseFrontmatter(yaml: string): Record<string, unknown> {
		const parsedFrontmatter = parseYaml(yaml) as unknown;

		if (this.isRecord(parsedFrontmatter) && !Array.isArray(parsedFrontmatter)) {
			return parsedFrontmatter;
		}

		return {};
	}

	/**
	 * Expands a File Explorer selection into markdown notes.
	 *
	 * Individual markdown files are included directly. Folders contribute every
	 * descendant markdown file. The map prevents duplicate writes when the user
	 * selects both a parent folder and one of its child folders or notes.
	 */
	private getMarkdownFilesFromSelection(files: TAbstractFile[]): TFile[] {
		const markdownFiles = new Map<string, TFile>();

		for (const file of files) {
			if (file instanceof TFile && file.extension === 'md') {
				markdownFiles.set(file.path, file);
			} else if (file instanceof TFolder) {
				for (const child of this.app.vault.getMarkdownFiles()) {
					if (this.isFileInsideFolder(child, file)) {
						markdownFiles.set(child.path, child);
					}
				}
			}
		}

		return Array.from(markdownFiles.values());
	}

	/**
	 * Checks whether a markdown file is contained by a folder path.
	 *
	 * The vault root is a special case because every file is inside it, while
	 * normal folders use a path prefix with a slash boundary.
	 */
	private isFileInsideFolder(file: TFile, folder: TFolder): boolean {
		if (folder.path === '/') {
			return true;
		}

		return file.path.startsWith(`${folder.path}/`);
	}

	/**
	 * Accesses Obsidian's native MenuItem.setSubmenu API through a typed wrapper.
	 *
	 * Some Obsidian typings do not expose setSubmenu even when the runtime
	 * supports it. This helper keeps submenu creation centralised and avoids the
	 * older click-fallback approach that could create empty or unreliable menus.
	 */
	private getSubmenu(item: MenuItem): Menu | null {
		const maybeSubmenuItem = item as MenuItem & {
			setSubmenu?: () => Menu;
		};

		return maybeSubmenuItem.setSubmenu?.() ?? null;
	}

	/**
	 * Enables smart folder inheritance for a folder path.
	 *
	 * This only stores the path. The selected File Explorer field and the global
	 * enabled-folders setting determine whether it receives inherited visuals.
	 */
	addSmartFolder(path: string): void {
		if (!this.settings.smartFolders.includes(path)) {
			this.settings.smartFolders.push(path);
			this.settings.smartFolders.sort((a, b) => a.localeCompare(b));
		}
	}

	/**
	 * Disables smart folder inheritance for a folder path.
	 */
	removeSmartFolder(path: string): void {
		this.settings.smartFolders = this.settings.smartFolders.filter((folderPath) => folderPath !== path);
	}

	/**
	 * Keeps stored smart folder paths valid after folder renames.
	 *
	 * Both the renamed folder itself and any enabled descendant paths are moved
	 * to the new prefix so users do not have to re-enable smart folders after
	 * reorganising the vault.
	 */
	private renameSmartFolder(oldPath: string, newPath: string): void {
		this.settings.smartFolders = this.settings.smartFolders.map((folderPath) => {
			if (folderPath === oldPath) {
				return newPath;
			}

			if (folderPath.startsWith(`${oldPath}/`)) {
				return `${newPath}${folderPath.slice(oldPath.length)}`;
			}

			return folderPath;
		});

		void this.saveSettings();
	}
}
