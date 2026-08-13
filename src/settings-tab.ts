import {
	App,
	ButtonComponent,
	ColorComponent,
	DropdownComponent,
	ExtraButtonComponent,
	Notice,
	PluginSettingTab,
	Setting,
	setIcon,
	TextComponent,
} from 'obsidian';

import type MetadataVisualsPlugin from './main';
import type { SettingDefinitionItem } from 'obsidian';
import {
	createDefaultRule,
	MetadataVisualRule,
	MetadataVisualRuleTarget,
} from './types';
import {
	getMetadataPropertyValue,
	metadataRuleFieldsMatch,
} from './services/metadata-rule-values';

const ICON_OPTIONS = [
	'circle',
	'square',
	'diamond',
	'triangle',
	'star',
	'check-circle',
	'alert-circle',
	'minus-circle',
	'dot',
	'tag',
	'bookmark',
	'flag',
	'pencil',
	'check',
	'x',
];

const TARGET_OPTIONS: Record<MetadataVisualRuleTarget, string> = {
	notes: 'Notes',
	folders: 'Folders',
	both: 'Both',
};

const WORKFLOW_VALUE_ORDER = ['To Do', 'In Progress', 'Done'];
const BASES_COLOUR_SETTING_NAME = 'Colour properties in Bases';
const BASES_COLOUR_SETTING_DESCRIPTION = 'Apply matching Metadata Visuals property colours to values displayed in Obsidian Bases.';
const FILE_EXPLORER_FIELD_SETTING_NAME = 'File Explorer field';
const FILE_EXPLORER_FIELD_SETTING_DESCRIPTION = 'Choose the metadata field whose rules colour File Explorer notes.';
const ENABLED_FOLDERS_SETTING_NAME = 'Colour enabled folders';
const ENABLED_FOLDERS_SETTING_DESCRIPTION = 'Apply the selected File Explorer field\'s visual rules to folders enabled from the File Explorer context menu.';
interface FieldDefinitionImportResult {
	foundDefinitions: boolean;
	changed: boolean;
}

interface FieldSelector {
	inputEl: HTMLInputElement;
	value: string;
}

/**
 * Settings tab for Metadata Visuals.
 *
 * Obsidian 1.13 uses a declarative wrapper so the tab participates in Settings
 * search. The compact rule editor stays imperative because its dynamic,
 * drag-and-drop rows do not fit the declarative control model. The legacy
 * display method remains solely for Obsidian 1.12.7 compatibility.
 */
export class MetadataVisualsSettingsTab extends PluginSettingTab {
	private hasAttemptedInitialFieldImport = false;
	private pendingValueFocusRuleId: string | null = null;

	constructor(
		app: App,
		private readonly plugin: MetadataVisualsPlugin,
	) {
		super(app, plugin);
	}

	/** Registers the custom editor with Obsidian's 1.13 Settings system. */
	getSettingDefinitions(): SettingDefinitionItem[] {
		return [{
			name: 'Metadata Visuals',
			desc: 'Configure metadata labels, File Explorer visuals, smart folders, and bulk updates.',
			render: (setting) => {
				setting.settingEl.empty();
				setting.settingEl.addClass('metadata-visuals-settings-root');
				this.renderSettings(setting.settingEl.createDiv('metadata-visuals-settings-content'));
			},
		}];
	}

	/**
	 * Rebuilds the entire settings page from current settings.
	 *
	 * The settings UI is small enough that a full redraw after structural
	 * changes is simpler and safer than incremental DOM updates. Input controls
	 * save directly into plugin.settings and then call plugin.saveSettings().
	 */
	display(): void {
		this.renderSettings(this.containerEl);
	}

	/** Renders the dynamic settings editor into the supplied root element. */
	private renderSettings(containerEl: HTMLElement): void {

		this.normalizeRuleValues();
		this.normalizeAllowedValues();
		this.importFieldDefinitionsOnFirstDisplay();

		const fields = this.getKnownMetadataFields();

		containerEl.empty();

		const headerEl = containerEl.createDiv('metadata-visuals-settings-header');

		headerEl.createDiv({
			cls: 'metadata-visuals-settings-title',
			text: 'Metadata Visuals',
		});
		headerEl.createDiv({
			cls: 'metadata-visuals-settings-description',
			text: 'Create visual labels from frontmatter metadata.',
		});

		new Setting(containerEl)
			.setName('Colour note metadata')
			.addToggle((toggle) => {
				toggle
					.setValue(this.plugin.settings.colourMetadata)
					.onChange(async (value) => {
						this.plugin.settings.colourMetadata = value;
						await this.plugin.saveSettings();
					});
				toggle.toggleEl.setAttribute('aria-label', 'Colour note metadata');
			});

		new Setting(containerEl)
			.setName(BASES_COLOUR_SETTING_NAME)
			.setDesc(BASES_COLOUR_SETTING_DESCRIPTION)
			.addToggle((toggle) => {
				toggle
					.setValue(this.plugin.settings.colourBases)
					.onChange(async (value) => {
						this.plugin.settings.colourBases = value;
						await this.plugin.saveSettings();
					});
				toggle.toggleEl.setAttribute('aria-label', BASES_COLOUR_SETTING_NAME);
			});

		this.plugin.ensureFileExplorerField();
		const fileExplorerFields = Array.from(this.groupRulesByField().keys());
		new Setting(containerEl)
			.setName(FILE_EXPLORER_FIELD_SETTING_NAME)
			.setDesc(FILE_EXPLORER_FIELD_SETTING_DESCRIPTION)
			.addDropdown((dropdown) => {
				for (const field of fileExplorerFields) {
					dropdown.addOption(field, field);
				}

				dropdown
					.setValue(this.plugin.settings.fileExplorerField)
					.onChange(async (field) => {
						this.plugin.settings.fileExplorerField = field;
						await this.plugin.saveSettings();
						this.refreshSettings();
					});
			});

		new Setting(containerEl)
			.setName(ENABLED_FOLDERS_SETTING_NAME)
			.setDesc(ENABLED_FOLDERS_SETTING_DESCRIPTION)
			.addToggle((toggle) => {
				toggle
					.setValue(this.plugin.settings.colourEnabledFolders)
					.onChange(async (value) => {
						this.plugin.settings.colourEnabledFolders = value;
						await this.plugin.saveSettings();
					});
				toggle.toggleEl.setAttribute('aria-label', ENABLED_FOLDERS_SETTING_NAME);
			});

		const actionsEl = containerEl.createDiv('metadata-visuals-actions');
		const actionsTextEl = actionsEl.createDiv('metadata-visuals-actions-text');
		const actionsControlsEl = actionsEl.createDiv('metadata-visuals-actions-controls');
		const existingGroupFields = Array.from(this.groupRulesByField().keys());
		const availableNewFields = fields.filter((field) => !existingGroupFields
			.some((existingField) => metadataRuleFieldsMatch(existingField, field)));
		let selectedNewField = '';
		let addRuleButtonEl: HTMLButtonElement | null = null;

		actionsTextEl.createDiv({
			cls: 'metadata-visuals-actions-title',
			text: 'Rules',
		});
		actionsTextEl.createDiv({
			cls: 'metadata-visuals-actions-description',
			text: 'Create a label group from a known metadata field.',
		});

		const fieldSelectorEl = actionsControlsEl.createDiv('metadata-visuals-action-field');
		fieldSelectorEl.createSpan({
			cls: 'metadata-visuals-action-field-label',
			text: 'Field',
		});
		const fieldSelector = new TextComponent(fieldSelectorEl);
		this.configureFieldSelector(
			fieldSelector,
			selectedNewField,
			availableNewFields,
			(value) => {
				selectedNewField = value;
				if (addRuleButtonEl) {
					addRuleButtonEl.disabled = selectedNewField === '';
				}
			},
		);
		fieldSelector.setPlaceholder('Select');

		const addRuleButton = new ButtonComponent(actionsControlsEl)
			.setButtonText('Add rule')
			.onClick(async () => {
				if (selectedNewField === '') {
					return;
				}

				const importResult = await this.importFieldDefinitions();
				const existingFields = Array.from(this.groupRulesByField().keys())
					.filter((field) => !metadataRuleFieldsMatch(field, selectedNewField));
				const refreshedFields = this.getKnownMetadataFields()
					.filter((field) => !existingFields.some((existingField) => metadataRuleFieldsMatch(existingField, field)));

				if (!refreshedFields.some((field) => metadataRuleFieldsMatch(field, selectedNewField))) {
					selectedNewField = '';
					this.refreshSettings();
					return;
				}

				if (importResult.foundDefinitions) {
					new Notice('Imported field definitions.');
				} else {
					new Notice('No field definitions found; using values found in notes.');
				}

				this.setCollapsedRuleGroup(selectedNewField, false);
				this.plugin.settings.rules.push(...this.createRulesForFieldValues(selectedNewField));
				await this.plugin.saveSettings();
				this.refreshSettings();
			});

		addRuleButtonEl = addRuleButton.buttonEl;
		addRuleButtonEl.disabled = selectedNewField === '';
		addRuleButtonEl.addClass('metadata-visuals-action-button');

		for (const [field, rules] of this.groupRulesByField()) {
			this.renderRuleGroup(containerEl, field, rules);
		}

		this.renderAboutFooter(containerEl);
	}

	/**
	 * Rebuilds the tab through the available Settings API.
	 *
	 * Obsidian 1.13 refreshes the declarative definition and its custom render
	 * callback. Obsidian 1.12.7 does not provide update(), so it uses the legacy
	 * display method retained for that supported version.
	 */
	private refreshSettings(): void {
		const tab = this as unknown as { update?: () => void };

		if (typeof tab.update === 'function') {
			tab.update();
			return;
		}

		const legacyTab = this as unknown as { display: () => void };
		legacyTab.display();
	}

	/**
	 * Renders the compact About / Support footer at the bottom of settings.
	 *
	 * The version comes from Obsidian's loaded plugin manifest rather than from
	 * a duplicated constant, so the footer stays correct after normal version
	 * bumps. Links are opened through Obsidian's runtime external opener when it
	 * is available, with a browser window fallback for older typings/runtimes.
	 */
	private renderAboutFooter(containerEl: HTMLElement): void {
		const footerEl = containerEl.createDiv('metadata-visuals-about-footer');
		const identityEl = footerEl.createDiv('metadata-visuals-about-identity');
		this.renderAboutLogo(identityEl);

		const identityTextEl = identityEl.createDiv('metadata-visuals-about-identity-text');

		identityTextEl.createDiv({
			cls: 'metadata-visuals-about-title',
			text: 'Metadata Visuals',
		});
		identityTextEl.createDiv({
			cls: 'metadata-visuals-about-version',
			text: `Version ${this.plugin.manifest.version}`,
		});
		identityTextEl.createDiv({
			cls: 'metadata-visuals-about-credit',
			text: 'Created by Anthony Fitzpatrick',
		});
		identityTextEl.createDiv({
			cls: 'metadata-visuals-about-credit',
			text: 'Wolf 359 Press AB',
		});

		const linksEl = footerEl.createDiv('metadata-visuals-about-links');
		const primaryLinksEl = linksEl.createDiv('metadata-visuals-about-links-row');
		const secondaryLinksEl = linksEl.createDiv('metadata-visuals-about-links-row');
		const links: Array<{
			icon?: string;
			className?: string;
			label: string;
			primary?: boolean;
			url: string;
		}> = [
			{
				icon: 'bug',
				label: 'Report a bug',
				primary: true,
				url: 'https://github.com/anthonyfitzpatrick/obsidian-metadata-visuals/issues/new?template=bug_report.yml&title=%5BBug%20report%5D%3A%20',
			},
			{
				icon: 'lightbulb',
				label: 'Feature request',
				primary: true,
				url: 'https://github.com/anthonyfitzpatrick/obsidian-metadata-visuals/issues/new?template=feature_request.yml&title=%5BFeature%20request%5D%3A%20',
			},
			{
				icon: 'user-round',
				label: 'Anthony Fitzpatrick',
				primary: true,
				url: 'https://www.anthonyfitzpatrick.me/',
			},
			{
				icon: 'globe',
				label: 'wolf359.app',
				url: 'https://wolf359.app/',
			},
			{
				icon: 'book-open',
				label: 'Wolf 359 Press',
				url: 'https://wolf359.press',
			},
			{
				className: 'metadata-visuals-about-link-coffee',
				label: 'Buy me a coffee',
				url: 'https://buymeacoffee.com/wolf359pressab',
			},
		];

		for (const link of links) {
			const linkEl = (link.primary ? primaryLinksEl : secondaryLinksEl).createEl('button', {
				cls: 'metadata-visuals-about-link',
				type: 'button',
			});
			if (link.className) {
				linkEl.addClass(link.className);
			}
			const iconEl = linkEl.createSpan({
				cls: 'metadata-visuals-about-link-icon',
				attr: {
					'aria-hidden': 'true',
				},
			});
			if (link.icon) {
				setIcon(iconEl, link.icon);
			} else {
				iconEl.addClass('metadata-visuals-about-link-image-icon');
			}
			linkEl.createSpan({
				cls: 'metadata-visuals-about-link-text',
				text: link.label,
			});
			linkEl.addEventListener('click', () => {
				this.openExternalUrl(link.url);
			});
		}
	}

	/**
	 * Renders the Metadata Visuals logo without reading an external asset file.
	 *
	 * Community Plugin installs only include main.js, manifest.json, and styles.css.
	 * Keeping the SVG markup inline means the About footer works in a standard
	 * install while preserving crisp vector rendering at the 48 px display size.
	 */
	private renderAboutLogo(containerEl: HTMLElement): void {
		const logoEl = containerEl.createDiv({
			cls: 'metadata-visuals-about-logo',
			attr: {
				'aria-label': 'Metadata Visuals logo',
				role: 'img',
			},
		});

		const svgMarkup = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" aria-hidden=\"true\" focusable=\"false\"><defs><linearGradient id=\"metadata-visuals-logo-bg\" x1=\"40\" x2=\"216\" y1=\"28\" y2=\"228\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#f8fafc\"/><stop offset=\"1\" stop-color=\"#e7ecf2\"/></linearGradient><linearGradient id=\"metadata-visuals-logo-tag\" x1=\"120\" x2=\"214\" y1=\"84\" y2=\"188\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#38bdf8\"/><stop offset=\".52\" stop-color=\"#22c55e\"/><stop offset=\"1\" stop-color=\"#f59e0b\"/></linearGradient></defs><rect width=\"256\" height=\"256\" rx=\"56\" fill=\"url(#metadata-visuals-logo-bg)\"/><g fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M66 58h124\" stroke=\"#26313f\" stroke-width=\"12\"/><path d=\"M66 198h124\" stroke=\"#26313f\" stroke-width=\"12\"/><circle cx=\"78\" cy=\"93\" r=\"8\" fill=\"#38bdf8\"/><path d=\"M99 93h52\" stroke=\"#53606f\" stroke-width=\"10\"/><circle cx=\"78\" cy=\"128\" r=\"8\" fill=\"#22c55e\"/><path d=\"M99 128h64\" stroke=\"#53606f\" stroke-width=\"10\"/><circle cx=\"78\" cy=\"163\" r=\"8\" fill=\"#f59e0b\"/><path d=\"M99 163h41\" stroke=\"#53606f\" stroke-width=\"10\"/><path d=\"M161 82h32l21 21v32l-53 53-53-53v-32z\" fill=\"url(#metadata-visuals-logo-tag)\" stroke=\"#26313f\" stroke-width=\"10\"/><circle cx=\"180\" cy=\"113\" r=\"8\" fill=\"#ffffff\" stroke=\"none\"/><path d=\"M145 126h31\" stroke=\"#ffffff\" stroke-width=\"9\"/><path d=\"M145 147h43\" stroke=\"#ffffff\" stroke-width=\"9\"/></g></svg>";
		const activeWindow = activeDocument.defaultView;

		if (!activeWindow) {
		   return;
		}

		const parser = new activeWindow.DOMParser();
		const svgDocument = parser.parseFromString(svgMarkup, 'image/svg+xml');
		logoEl.appendChild(activeDocument.importNode(svgDocument.documentElement, true));
	}

	/**
	 * Opens a support/documentation URL outside Obsidian.
	 *
	 * Some Obsidian builds expose an external URL helper at runtime before the
	 * TypeScript declarations include it. The narrow wrapper keeps that usage
	 * typed and avoids importing Electron, which would make the plugin less
	 * suitable for mobile and community-store installation.
	 */
	private openExternalUrl(url: string): void {
		const appWithExternalOpen = this.app as App & {
			openExternalUrl?: (externalUrl: string) => void;
			openExternal?: (externalUrl: string) => void;
		};

		if (appWithExternalOpen.openExternalUrl) {
			appWithExternalOpen.openExternalUrl(url);
			return;
		}

		if (appWithExternalOpen.openExternal) {
			appWithExternalOpen.openExternal(url);
			return;
		}

		window.open(url, '_blank', 'noopener');
	}

	/**
	 * Quietly imports known external field definitions the first time settings
	 * open.
	 *
	 * The Add rule selector is intentionally blank until the user chooses a
	 * field, but it still needs to know about fields whose possible values live
	 * in an external definition file and have not appeared in frontmatter yet.
	 * This one-time import keeps the UI standalone after the definitions are
	 * copied into Metadata Visuals data, and it avoids showing a notice just for
	 * opening settings.
	 */
	private importFieldDefinitionsOnFirstDisplay(): void {
		if (this.hasAttemptedInitialFieldImport) {
			return;
		}

		this.hasAttemptedInitialFieldImport = true;
		void this.importFieldDefinitions().then((result) => {
			if (result.changed) {
				this.refreshSettings();
			}
		});
	}

	/**
	 * Renders one metadata field group, such as "Editing Status".
	 *
	 * Each group shows its metadata field as read-only text and a Delete rule
	 * button that removes the entire group. Field selection happens only when
	 * creating a new group.
	 */
	private renderRuleGroup(
		containerEl: HTMLElement,
		field: string,
		rules: MetadataVisualRule[],
	): void {
		const groupEl = containerEl.createDiv('metadata-visuals-rule-group');
		const headerEl = groupEl.createDiv('metadata-visuals-rule-group-header');
		const titleEl = headerEl.createDiv('metadata-visuals-rule-group-title');
		const actionsEl = headerEl.createDiv('metadata-visuals-rule-group-actions');
		const isCollapsed = this.isRuleGroupCollapsed(field);

		groupEl.toggleClass('is-collapsed', isCollapsed);
		headerEl.addEventListener('click', (event) => {
			if (this.isInteractiveHeaderClick(event)) {
				return;
			}

			void this.setRuleGroupCollapsed(field, !this.isRuleGroupCollapsed(field));
		});

		const fieldTitleEl = titleEl.createDiv('metadata-visuals-field-title-row');
		const disclosureEl = fieldTitleEl.createSpan({
			cls: 'metadata-visuals-rule-group-disclosure',
			text: isCollapsed ? '▸' : '▾',
		});
		fieldTitleEl.createSpan({
			cls: 'metadata-visuals-field-name',
			text: field,
		});

		disclosureEl.setAttribute('aria-hidden', 'true');
		titleEl.createDiv({
			cls: 'metadata-visuals-field-count',
			text: `${rules.length} ${rules.length === 1 ? 'label' : 'labels'}`,
		});

		new Setting(actionsEl)
			.addButton((button) => {
				button
					.setButtonText('Delete rule')
					.onClick(async () => {
						for (const rule of rules) {
							const index = this.plugin.settings.rules.indexOf(rule);

							if (index >= 0) {
								this.plugin.settings.rules.splice(index, 1);
							}
						}

						this.setCollapsedRuleGroup(field, false);
						await this.plugin.saveSettings();
						this.refreshSettings();
					});
			});

		if (isCollapsed) {
			return;
		}

		const tableEl = groupEl.createDiv('metadata-visuals-rule-table');
		const tableHeaderEl = tableEl.createDiv('metadata-visuals-rule-table-header');

		for (const label of ['Drag', 'Value', 'Shape', 'Colour', 'Icon', 'Name', 'Target', 'Preview', 'Del']) {
			tableHeaderEl.createDiv({
				cls: 'metadata-visuals-rule-table-heading',
				text: label,
			});
		}

		for (const [index, rule] of rules.entries()) {
			this.renderRule(tableEl, rule, rules, index);
		}

		const addLabelActionEl = groupEl.createDiv('metadata-visuals-add-label-action');
		new ButtonComponent(addLabelActionEl)
			.setButtonText('Add label')
			.onClick(async () => {
				const newRule = this.createRuleForField(field);
				const lastRule = rules[rules.length - 1];
				const lastRuleIndex = lastRule
					? this.plugin.settings.rules.indexOf(lastRule)
					: -1;

				if (lastRuleIndex >= 0) {
					this.plugin.settings.rules.splice(lastRuleIndex + 1, 0, newRule);
				} else {
					this.plugin.settings.rules.push(newRule);
				}

				this.pendingValueFocusRuleId = newRule.id;
				await this.plugin.saveSettings();
				this.refreshSettings();
			});
	}

	/**
	 * Returns whether a field group is currently collapsed in the settings UI.
	 */
	private isRuleGroupCollapsed(field: string): boolean {
		return this.plugin.settings.collapsedRuleGroups.includes(field);
	}

	/**
	 * Persists one field group's collapsed/expanded state.
	 */
	private setCollapsedRuleGroup(field: string, collapsed: boolean): void {
		const collapsedRuleGroups = this.plugin.settings.collapsedRuleGroups;

		if (collapsed) {
			if (!collapsedRuleGroups.includes(field)) {
				collapsedRuleGroups.push(field);
				collapsedRuleGroups.sort((a, b) => a.localeCompare(b));
			}

			return;
		}

		this.plugin.settings.collapsedRuleGroups = collapsedRuleGroups
			.filter((collapsedField) => collapsedField !== field);
	}

	/**
	 * Updates one group's collapsed state and redraws the settings page.
	 */
	private async setRuleGroupCollapsed(field: string, collapsed: boolean): Promise<void> {
		this.setCollapsedRuleGroup(field, collapsed);
		await this.plugin.saveSettings();
		this.refreshSettings();
	}

	/**
	 * Prevents clicks on real controls from also toggling the disclosure state.
	 */
	private isInteractiveHeaderClick(event: MouseEvent): boolean {
		const targetEl = event.target;

		return targetEl instanceof HTMLElement
			&& targetEl.closest([
				'input',
				'button',
				'select',
				'textarea',
				'a',
				'.clickable-icon',
				'.metadata-visuals-rule-group-actions',
			].join(', ')) !== null;
	}

	/**
	 * Renders one compact table row for one field/value rule.
	 *
	 * The row exposes only the raw metadata value, visual shape, colour, icon and
	 * filename toggles, target, preview, and row delete action. The preview uses
	 * the same icon and filename-colour toggles so the user can see the File
	 * Explorer effect before matching any note.
	 */
	private renderRule(
		tableEl: HTMLElement,
		rule: MetadataVisualRule,
		rules: MetadataVisualRule[],
		index: number,
	): void {
		const rowEl = tableEl.createDiv('metadata-visuals-rule-table-row');
		const dragEl = rowEl.createDiv('metadata-visuals-rule-table-cell metadata-visuals-drag-cell');
		const valueEl = rowEl.createDiv('metadata-visuals-rule-table-cell metadata-visuals-value-cell');
		const iconEl = rowEl.createDiv('metadata-visuals-rule-table-cell metadata-visuals-icon-cell');
		const colorEl = rowEl.createDiv('metadata-visuals-rule-table-cell metadata-visuals-colour-cell');
		const showIconEl = rowEl.createDiv('metadata-visuals-rule-table-cell metadata-visuals-show-icon-cell');
		const colourNameEl = rowEl.createDiv('metadata-visuals-rule-table-cell metadata-visuals-colour-name-cell');
		const targetEl = rowEl.createDiv('metadata-visuals-rule-table-cell metadata-visuals-target-cell');
		const previewEl = rowEl.createDiv('metadata-visuals-rule-table-cell metadata-visuals-preview-cell');
		const deleteEl = rowEl.createDiv('metadata-visuals-rule-table-cell metadata-visuals-delete-cell');
		const previewIconEl = previewEl.createSpan('metadata-visuals-rule-preview-icon');
		const previewTextEl = previewEl.createSpan({
			cls: 'metadata-visuals-rule-preview-text',
			text: rule.value || 'New label',
		});

		dragEl.setAttribute('data-label', 'Drag');
		valueEl.setAttribute('data-label', 'Value');
		iconEl.setAttribute('data-label', 'Shape');
		colorEl.setAttribute('data-label', 'Colour');
		showIconEl.setAttribute('data-label', 'Icon');
		colourNameEl.setAttribute('data-label', 'Name');
		targetEl.setAttribute('data-label', 'Target');
		previewEl.setAttribute('data-label', 'Preview');
		deleteEl.setAttribute('data-label', 'Del');

		this.configureDragHandle(rowEl, dragEl, rules, index);
		this.updatePreview(previewIconEl, previewTextEl, rule);

		const valueInput = new TextComponent(valueEl);

		valueInput.inputEl.setAttribute('aria-label', 'Value');
		valueInput
			.setValue(rule.value)
			.setPlaceholder('New label')
			.onChange(async (value) => {
				rule.value = value;
				this.updatePreview(previewIconEl, previewTextEl, rule);
				await this.plugin.saveSettings();
			});

		if (this.pendingValueFocusRuleId === rule.id) {
			this.pendingValueFocusRuleId = null;
			window.setTimeout(() => valueInput.inputEl.focus(), 0);
		}

		const iconDropdown = new DropdownComponent(iconEl);

		iconDropdown.selectEl.setAttribute('aria-label', 'Icon');
		for (const icon of ICON_OPTIONS) {
			iconDropdown.addOption(icon, icon);
		}
		if (rule.icon && !ICON_OPTIONS.includes(rule.icon)) {
			iconDropdown.addOption(rule.icon, rule.icon);
		}
		iconDropdown
			.setValue(rule.icon || 'circle')
			.onChange(async (value) => {
				rule.icon = value;
				this.updatePreview(previewIconEl, previewTextEl, rule);
				await this.plugin.saveSettings();
			});

		const colorPicker = new ColorComponent(colorEl);

		colorPicker
			.setValue(rule.color)
			.onChange(async (value) => {
				rule.color = value;
				this.updatePreview(previewIconEl, previewTextEl, rule);
				await this.plugin.saveSettings();
			});

		const showIconCheckbox = showIconEl.createEl('input', {
			attr: {
				'aria-label': 'Show icon',
				type: 'checkbox',
			},
		});

		showIconCheckbox.checked = rule.showIcon;
		showIconCheckbox.addEventListener('change', () => {
			rule.showIcon = showIconCheckbox.checked;
			this.updatePreview(previewIconEl, previewTextEl, rule);
			void this.plugin.saveSettings();
		});

		showIconEl.createSpan({
			cls: 'metadata-visuals-toggle-label',
			text: 'Icon',
		});

		const colourNameCheckbox = colourNameEl.createEl('input', {
			attr: {
				'aria-label': 'Colour note name',
				type: 'checkbox',
			},
		});

		colourNameCheckbox.checked = rule.colourFilename;
		colourNameCheckbox.addEventListener('change', () => {
			rule.colourFilename = colourNameCheckbox.checked;
			this.updatePreview(previewIconEl, previewTextEl, rule);
			void this.plugin.saveSettings();
		});

		colourNameEl.createSpan({
			cls: 'metadata-visuals-toggle-label',
			text: 'Name',
		});

		const targetDropdown = new DropdownComponent(targetEl);

		for (const [value, label] of Object.entries(TARGET_OPTIONS)) {
			targetDropdown.addOption(value, label);
		}
		targetDropdown
			.setValue(rule.target)
			.onChange(async (value) => {
				rule.target = this.parseRuleTarget(value);
				await this.plugin.saveSettings();
			});

		const deleteButton = new ExtraButtonComponent(deleteEl);

		deleteButton.extraSettingsEl.setAttribute('aria-label', 'Delete rule');
		deleteButton.extraSettingsEl.setAttribute('title', 'Delete rule');
		deleteButton
			.setIcon('trash')
			.onClick(async () => {
				const index = this.plugin.settings.rules.indexOf(rule);

				if (index >= 0) {
					this.plugin.settings.rules.splice(index, 1);
				}

				await this.plugin.saveSettings();
				this.refreshSettings();
		});
	}

	/**
	 * Configures native browser drag/drop for one table row.
	 *
	 * Dragging is limited to the current metadata field group because the
	 * handler receives that group's rules array and only moves rows between
	 * indexes inside it. The stored settings array is reordered directly so the
	 * matcher continues to use the same persisted order after restart.
	 */
	private configureDragHandle(
		rowEl: HTMLElement,
		dragEl: HTMLElement,
		rules: MetadataVisualRule[],
		index: number,
	): void {
		const handleEl = dragEl.createSpan({
			cls: 'metadata-visuals-drag-handle',
			text: '☰',
		});

		handleEl.setAttribute('aria-label', 'Drag rule');
		handleEl.setAttribute('title', 'Drag rule');
		rowEl.draggable = true;

		rowEl.addEventListener('dragstart', (event) => {
			rowEl.addClass('metadata-visuals-rule-row-dragging');
			event.dataTransfer?.setData('text/plain', String(index));
			event.dataTransfer?.setDragImage(rowEl, 12, 12);
			if (event.dataTransfer) {
				event.dataTransfer.effectAllowed = 'move';
			}
		});

		rowEl.addEventListener('dragend', () => {
			rowEl.removeClass('metadata-visuals-rule-row-dragging');
		});

		rowEl.addEventListener('dragover', (event) => {
			event.preventDefault();
			rowEl.addClass('metadata-visuals-rule-row-drop-target');
			if (event.dataTransfer) {
				event.dataTransfer.dropEffect = 'move';
			}
		});

		rowEl.addEventListener('dragleave', () => {
			rowEl.removeClass('metadata-visuals-rule-row-drop-target');
		});

		rowEl.addEventListener('drop', (event) => {
			event.preventDefault();
			rowEl.removeClass('metadata-visuals-rule-row-drop-target');

			const fromIndex = Number(event.dataTransfer?.getData('text/plain'));

			if (!Number.isInteger(fromIndex) || fromIndex === index) {
				return;
			}

			this.moveRuleWithinGroup(rules, fromIndex, index);
			void this.plugin.saveSettings().then(() => this.refreshSettings());
		});
	}

	/**
	 * Moves one rule within its metadata-field group by splicing the underlying
	 * plugin.settings.rules array.
	 *
	 * The matcher already respects settings order, so persisting the reordered
	 * array is enough for both immediate preview redraws and restart persistence.
	 */
	private moveRuleWithinGroup(
		rules: MetadataVisualRule[],
		fromIndex: number,
		toIndex: number,
	): void {
		const movedRule = rules[fromIndex];
		const targetRule = rules[toIndex];

		if (!movedRule || !targetRule) {
			return;
		}

		const currentIndex = this.plugin.settings.rules.indexOf(movedRule);
		const targetIndex = this.plugin.settings.rules.indexOf(targetRule);

		if (currentIndex < 0 || targetIndex < 0) {
			return;
		}

		const [removedRule] = this.plugin.settings.rules.splice(currentIndex, 1);

		if (!removedRule) {
			return;
		}

		const insertionIndex = this.plugin.settings.rules.indexOf(targetRule);

		if (insertionIndex < 0) {
			this.plugin.settings.rules.splice(currentIndex, 0, removedRule);
			return;
		}

		this.plugin.settings.rules.splice(insertionIndex, 0, removedRule);
	}

	/**
	 * Configures a text input as a constrained frontmatter-field selector.
	 *
	 * Obsidian 1.12.7 compatibility rules out newer declarative settings
	 * controls, so this uses a datalist-backed TextComponent. The selector only
	 * accepts fields already found in vault frontmatter; invalid typed values are
	 * reverted on change/blur so rules cannot be created for non-existent fields.
	 */
	private configureFieldSelector(
		text: TextComponent,
		value: string,
		fields: string[],
		onSelect: (value: string) => void | Promise<void>,
	): FieldSelector {
		const inputEl = text.inputEl;
		const listId = `metadata-visuals-fields-${crypto.randomUUID()}`;
		const dataListEl = inputEl.parentElement?.createEl('datalist');

		if (!dataListEl) {
			return {
				inputEl,
				value,
			};
		}

		dataListEl.id = listId;
		inputEl.setAttribute('list', listId);
		inputEl.setAttribute('autocomplete', 'off');
		inputEl.setAttribute('aria-label', 'Metadata field');

		for (const field of fields) {
			dataListEl.createEl('option', { attr: { value: field } });
		}

		const selector: FieldSelector = {
			inputEl,
			value,
		};

		text
			.setValue(selector.value)
			.setPlaceholder(fields.length > 0 ? 'Search fields' : 'No frontmatter fields found');
		inputEl.disabled = fields.length === 0;

		inputEl.addEventListener('change', () => {
			const nextValue = inputEl.value.trim();

			if (!fields.includes(nextValue)) {
				inputEl.value = selector.value;
				return;
			}

			selector.value = nextValue;
			void onSelect(nextValue);
		});

		inputEl.addEventListener('blur', () => {
			if (!fields.includes(inputEl.value.trim())) {
				inputEl.value = selector.value;
			}
		});

		return selector;
	}
	/**
	 * Creates a blank new row under an existing metadata field group.
	 */
	private createRuleForField(field: string, value = ''): MetadataVisualRule {
		return {
			...createDefaultRule(),
			field,
			value,
			colourFilename: true,
			showIcon: true,
			target: 'both',
		};
	}

	/**
	 * Creates a complete rule group from every known value for a field.
	 *
	 * A group is initially populated from the field's available value list, which
	 * is why Add rule performs an import refresh before calling this method.
	 * Additional manual rows are created with createRuleForField(). The optional
	 * existingRules argument is retained for migration/rebuild scenarios where
	 * visual row configuration should be copied by matching normalised values.
	 */
	private createRulesForFieldValues(
		field: string,
		existingRules: MetadataVisualRule[] = [],
	): MetadataVisualRule[] {
		const values = this.getRuleValuesForField(field);
		const existingRulesByValue = new Map<string, MetadataVisualRule>();
		for (const rule of existingRules) {
			const normalizedValue = this.normalizeStatusValue(rule.value);
			if (!existingRulesByValue.has(normalizedValue)) {
				existingRulesByValue.set(normalizedValue, rule);
			}
		}

		if (values.length === 0) {
			const existingBlankRule = existingRulesByValue.get('');

			return [existingBlankRule
				? this.copyRuleForField(existingBlankRule, field, '')
				: this.createRuleForField(field)];
		}

		return values.map((value) => {
			const existingRule = existingRulesByValue.get(value);

			return existingRule
				? this.copyRuleForField(existingRule, field, value)
				: this.createRuleForField(field, value);
		});
	}

	/**
	 * Copies an existing row's visual configuration onto a regenerated field
	 * value.
	 *
	 * The new id is deliberate: the regenerated row represents a fresh field/
	 * value slot even though it inherits visual choices such as icon, colour,
	 * target, and filename colouring from a previous row.
	 */
	private copyRuleForField(
		rule: MetadataVisualRule,
		field: string,
		value: string,
	): MetadataVisualRule {
		return {
			...rule,
			id: crypto.randomUUID(),
			field,
			value,
		};
	}

	/**
	 * Returns the values available for rule rows under a field.
	 *
	 * Plugin-owned registry values and discovered frontmatter values are merged.
	 * The registry is populated only by saved settings and optional
	 * one-time imports from external field-definition files. Once imported, the
	 * plugin no longer needs the source plugin or file to remain installed.
	 */
	private getRuleValuesForField(field: string): string[] {
		return this.sortMetadataValues(this.deduplicateValues([
			...this.getConfiguredValuesForField(field),
			...this.getFrontmatterValues(field),
		]).filter((value) => value !== ''));
	}

	/**
	 * Returns non-empty configured potential values for a field.
	 */
	private getConfiguredValuesForField(field: string): string[] {
		return this.getAllowedValues(field)
			.filter((value) => value !== '');
	}

	/**
	 * Returns the plugin-owned allowed values for a field.
	 */
	private getAllowedValues(field: string): string[] {
		return Object.entries(this.plugin.settings.allowedValues)
			.find(([storedField]) => metadataRuleFieldsMatch(storedField, field))?.[1] ?? [];
	}

	/**
	 * Safely parses a rule target selected in the row dropdown.
	 */
	private parseRuleTarget(value: string): MetadataVisualRuleTarget {
		if (value === 'notes' || value === 'folders' || value === 'both') {
			return value;
		}

		return 'both';
	}

	/**
	 * Builds the metadata-field selector source.
	 *
	 * Core Obsidian only knows fields already used in notes, while Metadata
	 * Visuals can also know imported field definitions. Merging both sources lets
	 * Add rule offer fields whose possible values were imported but are not yet
	 * present in any note frontmatter.
	 */
	private getKnownMetadataFields(): string[] {
		const fields = this.getFrontmatterFields();

		for (const field of Object.keys(this.plugin.settings.allowedValues)) {
			const normalizedField = field.trim();

			if (normalizedField) {
				if (!fields.some((existingField) => metadataRuleFieldsMatch(existingField, normalizedField))) {
					fields.push(normalizedField);
				}
			}
		}

		return fields.sort((a, b) => a.localeCompare(b));
	}

	/**
	 * Imports external field definitions into this plugin's own value registry.
	 *
	 * The import is deliberately one-time and optional. Metadata Visuals reads
	 * known local definition files when they are available, copies field names
	 * and configured values into its own data.json, and then operates
	 * independently from that point onward.
	 */
	private async importFieldDefinitions(): Promise<FieldDefinitionImportResult> {
		const definitions = await this.readMetadataMenuFieldDefinitions();

		if (definitions.size === 0) {
			return {
				changed: false,
				foundDefinitions: false,
			};
		}

		let changed = false;

		for (const [field, values] of definitions) {
			const storedField = Object.keys(this.plugin.settings.allowedValues)
				.find((existingField) => metadataRuleFieldsMatch(existingField, field)) ?? field;
			const existingValues = this.plugin.settings.allowedValues[storedField] ?? [];
			const mergedValues = this.sortMetadataValues(
				this.deduplicateValues([...existingValues, ...values])
					.filter((value) => value !== ''),
			);
			const shouldStoreField = !(storedField in this.plugin.settings.allowedValues)
				|| existingValues.join('\u0000') !== mergedValues.join('\u0000');

			if (shouldStoreField) {
				this.plugin.settings.allowedValues[storedField] = mergedValues;
				changed = true;
			}
		}

		if (changed) {
			await this.plugin.saveSettings();
		}

		return {
			changed,
			foundDefinitions: true,
		};
	}

	/**
	 * Reads Metadata Menu's data file when it exists and extracts preset fields.
	 *
	 * This is an import adapter, not a runtime dependency. The code uses only
	 * Obsidian's vault adapter and defensive JSON parsing so the plugin remains
	 * compatible with Obsidian 1.12.7 and continues to work if Metadata Menu is
	 * absent, disabled, or later removed.
	 */
	private async readMetadataMenuFieldDefinitions(): Promise<Map<string, string[]>> {
		const definitionsPath = `${this.app.vault.configDir}/plugins/metadata-menu/data.json`;

		if (await this.app.vault.adapter.exists(definitionsPath)) {
			try {
				return this.parseMetadataMenuData(
					JSON.parse(await this.app.vault.adapter.read(definitionsPath)) as unknown,
				);
			} catch {
				return new Map();
			}
		}

		return new Map();
	}

	/**
	 * Extracts field names and configured value lists from Metadata Menu data.
	 *
	 * The inspected Metadata Menu data.json stores an array at presetFields. Each
	 * field has a name, and Select fields store their configured possible values
	 * in options.valuesList as an object whose numeric string keys preserve the
	 * configured order. This parser supports that structure directly and ignores
	 * malformed entries so a bad external data file cannot corrupt Metadata
	 * Labels settings.
	 */
	private parseMetadataMenuData(data: unknown): Map<string, string[]> {
		const definitions = new Map<string, string[]>();

		if (!this.isRecord(data) || !Array.isArray(data.presetFields)) {
			return definitions;
		}

		for (const presetField of data.presetFields) {
			if (!this.isRecord(presetField) || typeof presetField.name !== 'string') {
				continue;
			}

			const field = presetField.name.trim();

			if (!field) {
				continue;
			}

			definitions.set(
				field,
				this.sortMetadataValues(
					this.deduplicateValues(this.getMetadataMenuValues(presetField))
						.filter((value) => value !== ''),
				),
			);
		}

		return definitions;
	}

	/**
	 * Returns configured possible values from a Metadata Menu preset field.
	 *
	 * The actual Metadata Menu file in this vault uses:
	 *
	 * options: {
	 *   sourceType: "ValuesList",
	 *   valuesList: { "1": "First Draft", "2": "Published" }
	 * }
	 *
	 * Sorting by numeric keys keeps values such as Editing Stage in the order
	 * configured by the source before they are copied into Metadata Visuals.
	 */
	private getMetadataMenuValues(presetField: Record<string, unknown>): string[] {
		const options = presetField.options;

		if (!this.isRecord(options)) {
			return [];
		}

		const valuesList = options.valuesList;

		if (Array.isArray(valuesList)) {
			return valuesList.filter((value): value is string => typeof value === 'string');
		}

		if (this.isRecord(valuesList)) {
			return Object.entries(valuesList)
				.sort(([keyA], [keyB]) => Number(keyA) - Number(keyB))
				.map(([, value]) => value)
				.filter((value): value is string => typeof value === 'string');
		}

		return [];
	}

	/**
	 * Narrowing helper for parsed JSON data from optional external sources.
	 */
	private isRecord(value: unknown): value is Record<string, unknown> {
		return typeof value === 'object' && value !== null;
	}

	/**
	 * Scans the vault metadata cache for existing frontmatter field names.
	 *
	 * The settings UI uses this list to keep field selection writer-friendly and
	 * prevent typos from creating rules that can never match any existing notes.
	 */
	private getFrontmatterFields(): string[] {
		const fields = new Set<string>();

		for (const file of this.app.vault.getMarkdownFiles()) {
			const frontmatter = this.app.metadataCache.getFileCache(file)?.frontmatter;

			if (!frontmatter) {
				continue;
			}

			for (const field of Object.keys(frontmatter)) {
				fields.add(field);
			}
		}

		return Array.from(fields).sort((a, b) => a.localeCompare(b));
	}

	/**
	 * Scans existing notes for the selectable values of one metadata field.
	 *
	 * Values are normalised before entering the selector, so notes containing
	 * "🔴 To Do" contribute the clean selectable value "To Do". Arrays are
	 * flattened because YAML frontmatter fields can store multiple values.
	 */
	private getFrontmatterValues(field: string): string[] {
		const values = new Set<string>();

		for (const file of this.app.vault.getMarkdownFiles()) {
			const frontmatter = this.app.metadataCache.getFileCache(file)?.frontmatter;

			const value = getMetadataPropertyValue(frontmatter, field);
			if (value === undefined) {
				continue;
			}

			for (const normalizedValue of this.getNormalizedMetadataValues(value)) {
				values.add(normalizedValue);
			}
		}

		return this.sortMetadataValues(Array.from(values));
	}

	/**
	 * Sorts field values for predictable rule generation and selector display.
	 *
	 * Common workflow statuses are promoted to the top in the same order writers
	 * expect to see them, while every other value remains alphabetical.
	 */
	private sortMetadataValues(values: string[]): string[] {
		return values.sort((a, b) => {
			const workflowIndexA = WORKFLOW_VALUE_ORDER.indexOf(a);
			const workflowIndexB = WORKFLOW_VALUE_ORDER.indexOf(b);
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
	 * Extracts normalised string values from a frontmatter scalar or array.
	 */
	private getNormalizedMetadataValues(value: unknown): string[] {
		if (Array.isArray(value)) {
			return value.flatMap((item) => this.getNormalizedMetadataValues(item));
		}

		if (
			value === null
			|| value === undefined
			|| (
				typeof value !== 'string'
				&& typeof value !== 'number'
				&& typeof value !== 'boolean'
			)
		) {
			return [];
		}

		const normalizedValue = this.normalizeStatusValue(String(value));

		return normalizedValue ? [normalizedValue] : [];
	}

	/**
	 * Groups rules by metadata field for the settings table.
	 *
	 * Legacy or partially migrated rules without a field are displayed under
	 * Editing Status so they remain visible and editable instead of disappearing.
	 */
	private groupRulesByField(): Map<string, MetadataVisualRule[]> {
		const groups = new Map<string, MetadataVisualRule[]>();

		for (const rule of this.plugin.settings.rules) {
			const field = rule.field || 'Editing Status';
			const existingGroup = Array.from(groups.entries())
				.find(([existingField]) => metadataRuleFieldsMatch(existingField, field));
			const groupField = existingGroup?.[0] ?? field;
			const rules = existingGroup?.[1] ?? [];

			rules.push(rule);
			groups.set(groupField, rules);
		}

		return groups;
	}

	/**
	 * Cleans saved rule values before rendering the settings table.
	 *
	 * This migrates legacy emoji-prefixed values out of the stored Value field.
	 * The icon, shape, and colour columns remain responsible for the visual
	 * status marker shown in settings previews and the File Explorer.
	 */
	private normalizeRuleValues(): void {
		let changed = false;

		for (const rule of this.plugin.settings.rules) {
			const normalizedValue = this.normalizeStatusValue(rule.value);

			if (rule.value !== normalizedValue) {
				rule.value = normalizedValue;
				changed = true;
			}
		}

		if (changed) {
			void this.plugin.saveSettings();
		}
	}

	/**
	 * Cleans all plugin-owned allowed values before rendering controls.
	 *
	 * This keeps data.json standalone and predictable: values are normalised,
	 * duplicates are removed, and no new field/value lists are created.
	 */
	private normalizeAllowedValues(): void {
		let changed = false;

		for (const [field, values] of Object.entries(this.plugin.settings.allowedValues)) {
			const normalizedValues = this.deduplicateValues(values);

			if (values.join('\u0000') !== normalizedValues.join('\u0000')) {
				this.plugin.settings.allowedValues[field] = normalizedValues;
				changed = true;
			}
		}

		if (changed) {
			void this.plugin.saveSettings();
		}
	}

	/**
	 * Normalises and deduplicates value lists while preserving input order.
	 *
	 * Blank values are kept only for callers that are working with an active
	 * placeholder row. Rule generation and imports filter blanks back out before
	 * saving registry values.
	 */
	private deduplicateValues(values: string[]): string[] {
		const deduplicatedValues: string[] = [];
		let hasBlankValue = false;

		for (const value of values) {
			const normalizedValue = this.normalizeStatusValue(value);

			if (!normalizedValue) {
				hasBlankValue = true;
				continue;
			}

			if (!deduplicatedValues.includes(normalizedValue)) {
				deduplicatedValues.push(normalizedValue);
			}
		}

		if (hasBlankValue) {
			deduplicatedValues.push('');
		}

		return deduplicatedValues;
	}

	/**
	 * Removes leading status emoji from metadata values shown or stored by the
	 * settings UI.
	 */
	private normalizeStatusValue(value: string): string {
		return value
			.replace(/^[\s🔴🟠🟢🟡🔵🟣⚫⚪🟤]+/u, '')
			.trim();
	}

	/**
	 * Updates a row preview to mirror the current rule toggles.
	 *
	 * The preview intentionally shows the raw metadata value as the text and
	 * uses icon/colour settings for the visual effect, matching how note and
	 * folder rows will appear in the File Explorer.
	 */
	private updatePreview(
		iconEl: HTMLElement,
		textEl: HTMLElement,
		rule: MetadataVisualRule,
	): void {
		iconEl.empty();
		iconEl.style.color = rule.color;
		setIcon(iconEl, rule.icon || 'circle');
		iconEl.style.display = rule.showIcon ? '' : 'none';
		textEl.style.color = rule.colourFilename ? rule.color : '';
		textEl.setText(rule.value || 'New label');
	}
}
