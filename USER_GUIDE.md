<p align="center">
  <img src="assets/icon.svg" alt="Metadata Visuals logo" width="96" height="96">
</p>

# Metadata Visuals User Guide

Metadata Visuals turns frontmatter properties into consistent visual labels while keeping the stored metadata clean. One rule can colour a value in normal note Properties, the File Explorer, enabled folders, and compatible native Obsidian Bases views.

This guide is the detailed companion to the [README](README.md).

## Contents

- [Installation and first launch](#2-installation-and-first-launch)
- [Understanding Metadata Visuals rules](#3-understanding-metadata-visuals-rules)
- [Global display settings](#5-global-display-settings)
- [Note Properties](#6-note-properties)
- [File Explorer and folders](#7-file-explorer-and-folders)
- [Obsidian Bases](#8-obsidian-bases)
- [Practical workflows](#9-practical-workflows)
- [Troubleshooting](#10-troubleshooting)
- [Limitations](#11-limitations)
- [Reporting bugs and requesting features](#12-reporting-bugs-and-requesting-features)

## 1. Introduction

### 1.1 What Metadata Visuals does

Create a rule for a field and value—for example, `status` / `Draft`—then choose its colour and File Explorer presentation. The same rule can colour compatible Property and Bases values without changing the note’s frontmatter.

```yaml
status: Draft
stage: Draft
publication-state: Draft
```

These are separate property/value pairs. They may legitimately have different rules and colours: Status / Draft red, Stage / Draft blue, and publication-state / Draft purple.

### 1.2 Terminology

| Term | Meaning |
| --- | --- |
| **Field** | A frontmatter property name, such as `status` or `Editing Stage`. |
| **Value** | The content stored in a field, such as `Draft` or `Complete`. |
| **Rule group** | All visual labels for one field. |
| **Label** | One value row inside a rule group. |
| **Rule** | The saved visual configuration for one field/value label. |
| **Target** | Whether a rule can apply to notes, folders, or both for File Explorer/folder behaviour. |

### 1.3 Supported Obsidian surfaces

| Surface | Support |
| --- | --- |
| Normal note Properties | Supported |
| File Explorer notes | Supported through the selected File Explorer field |
| Enabled folders | Supported when enabled globally and from the folder context menu |
| Native Bases Table | Supported |
| Native Bases Card | Supported |
| Embedded Bases Table/Card | Supported |
| Native Bases List | Intentionally unsupported |

## 2. Installation and first launch

### 2.1 Installation

Install Metadata Visuals from **Settings → Community plugins** when available, or manually place `manifest.json`, `main.js`, and `styles.css` in `<vault>/.obsidian/plugins/metadata-visuals/`. Enable the plugin in Community plugins.

Metadata Visuals works without Metadata Menu, Dataview, Templater, or Iconize. If Metadata Menu is installed, its local Select definitions can be imported as a convenient source of possible values; the imported values are retained by Metadata Visuals.

### 2.2 Opening settings

Open **Settings → Metadata Visuals**. The global settings are at the top, followed by the Rules area and the information/footer card.

<div align="center">

<img src="assets/User%20Guide%20Images/metadata-visuals-01-settings-overview.png" alt="Metadata Visuals settings with global display controls and expanded rule groups">

<em>Global display settings choose where existing rules appear; expanded groups define each field/value visual.</em>

</div>

The global settings appear above the Rules area. Expanded `status` and `stage` groups show their label counts, editable rows, and the group-level **Add label** action.

### 2.3 Initial setup

Start with a field already used in at least one note, such as `status`. Add a group, configure its labels, then choose whether it should also drive File Explorer visuals or Bases colouring. You can add values later; creating a group is not a one-time-only decision.

## 3. Understanding Metadata Visuals rules

### 3.1 Rule groups and labels

A rule group represents one field. A `status` group might contain `Complete`, `Draft`, and `Review`. The group header shows its name and current label count; expand it to edit its table. Deleting **Delete rule** removes the whole group, not just one value.

### 3.2 Rule row controls

| Control | Meaning |
| --- | --- |
| **Drag** | Reorders labels within that group. Order is saved. |
| **Value** | The editable frontmatter value to match. |
| **Shape** | The icon shape used when the File Explorer icon is shown. |
| **Colour** | The visual colour used by the rule. |
| **Icon** | Shows or hides the File Explorer icon. |
| **Name** | Colours or leaves native the File Explorer note/folder name. |
| **Target** | Limits a rule to Notes, Folders, or Both for File Explorer/folder behaviour. |
| **Preview** | A compact preview of the shape, colour, icon, and name choices. |
| **Del** | Deletes only this label. |

The row controls do not create a second Bases rule model. Bases reuses the same field/value rule and its Colour. Shape, Icon, Name, and Target describe File Explorer/folder presentation.

<div align="center">

<img src="assets/User%20Guide%20Images/screenshot-02-add-rule-header.png" alt="Metadata Visuals Rules header with a field selector and Add rule button">

<em>Add rule creates a group for a metadata field; it does not add a value to an existing group.</em>

</div>

Use the field selector and **Add rule** to create a new group.

<div align="center">

<img src="assets/User%20Guide%20Images/metadata-visuals-03-expanded-rule-group.png" alt="Expanded status rule group with editable label controls">

<em>An expanded group keeps all labels for one field together.</em>

</div>

The `status` header shows its three labels above rows for Complete, Review, and Draft. Each row represents one value. **Drag** changes order; **Value** sets the matched frontmatter value; **Shape**, **Colour**, **Icon**, and **Name** control File Explorer presentation; and **Target** limits that presentation to Notes, Folders, or Both. **Preview** summarises the current settings, **Del** removes a label, and **Delete rule** removes the whole field group. **Add label** appends a value only to the current group.

### 3.3 Matching, field identity, and precedence

Rules match a field and value together. Field matching ignores case, so `Status`, `status`, and `STATUS` identify the same frontmatter property without changing how that key is stored or displayed. Values are compared after surrounding whitespace and supported leading status emoji are ignored; for example, `To Do` and `🔴 To Do` are compatible values.

If more than one rule matches the same field/value pair, the first matching rule in the configured order wins everywhere Metadata Visuals applies rules. For example, if a `Status` / `Draft` rule coloured red appears before an otherwise identical blue rule, Draft uses red. Drag the relevant label to change that precedence; Metadata Visuals does not choose a result based on the current view, row position, or the visible text alone.

## 4. Creating and maintaining rules

### 4.1 Creating a rule group

Choose a known field in the top-level selector and select **Add rule**. Metadata Visuals uses known values from frontmatter and any imported local definitions to populate initial labels. The selector stays blank until you choose a field; **Add rule** is disabled until then.

### 4.2 Adding a label

**Add rule** and **Add label** solve different jobs:

- **Add rule** creates a group for a new field.
- **Add label** appends a blank, editable label to the expanded group you are viewing.

For example, if `status` has Complete and Review, expand it, select **Add label**, enter `Draft`, and configure its colour. The count immediately changes from `2 labels` to `3 labels`. A new blank label is safe: it does not match empty or missing metadata until you enter a non-empty value.

<div align="center">

<img src="assets/User%20Guide%20Images/metadata-visuals-04-add-label-before.png" alt="Status rule group with Complete and Review labels before adding Draft">

<img src="assets/User%20Guide%20Images/metadata-visuals-04-add-label-after.png" alt="Status rule group with Draft added as a third label">

<em>Before and after: Add label adds an editable value without recreating the field group.</em>

</div>

The `status` group starts with Complete and Review. **Add label** creates a third editable row; after entering Draft and configuring its appearance, the existing rules remain unchanged.

### 4.3 Editing, reordering, and deleting labels

Edit the Value or any visual control directly in the row. Drag a row by **Drag** to change the group’s order. Use **Del** to delete only that value. Both deletion and reordering save immediately; deleting a new blank row leaves no placeholder behind. If duplicate rules match the same field/value pair, the first configured rule wins, so reorder the rules to change the result.

### 4.4 Deleting a group

Use **Delete rule** in the group header to remove every label for that field. This can affect Properties, Bases, File Explorer, folders, and bulk update actions that relied on the group.

## 5. Global display settings

### 5.1 Colour note metadata

Enable **Colour note metadata** to colour matching values in the normal note **Properties** interface. It uses all matching rule groups, not only the File Explorer field.

### 5.2 Colour properties in Bases

Enable **Colour properties in Bases** to reuse compatible existing rules in supported native Bases Table and Card views. Turning it off removes Metadata Visuals’ Bases colours while leaving your rules and normal Properties/File Explorer settings intact.

### 5.3 File Explorer field

**File Explorer field** selects the one group whose rules colour File Explorer note names and supply their optional icons. This prevents several unrelated fields from competing to style the same note row. Changing the selection updates visible File Explorer visuals using that field’s rules.

### 5.4 Colour enabled folders

**Colour enabled folders** allows the selected File Explorer field to colour folders that you explicitly enable from the File Explorer context menu. It does not automatically colour every folder. A folder must be enabled using **Metadata Visuals → Enable smart folder rule**.

## 6. Note Properties

### 6.1 How matching works

With **Colour note metadata** enabled, Metadata Visuals matches the Property’s field and value against configured rules and colours the matching visible value. Field-name matching is case-insensitive, so `Status`, `status`, and `STATUS` identify the same property without changing the stored key. A rule for another field does not take over merely because the same text appears elsewhere.

Leading status emoji are ignored for matching. For compatibility, `To Do` and `🔴 To Do` are treated as the same value. The stored metadata is not rewritten merely for colouring.

<div align="center">

<img src="assets/User%20Guide%20Images/screenshot-08-properties-colouring.png" alt="Obsidian Properties with matching Metadata Visuals values coloured">

<em>Normal note Properties use the same field/value rules as the rest of Metadata Visuals.</em>

</div>

Matching values are coloured while Property names remain native. Each value is resolved against its own field rather than by visible text alone.

### 6.2 Live changes

Changing frontmatter, a rule value, or a rule colour refreshes visible Properties through the normal settings lifecycle. If a value is unmatched, Metadata Visuals removes its own colour rather than leaving a stale result.

## 7. File Explorer and folders

### 7.1 Selecting and applying the field

Choose the group in **File Explorer field**. For a matching markdown note, the rule can show its Shape as an icon and colour the note name according to the row’s **Icon** and **Name** controls. Only rules from that selected field are used here; Properties and Bases can still use all groups.

<div align="center">

<img src="assets/User%20Guide%20Images/screenshot-09-smart-folder-inheritance.png" alt="Obsidian File Explorer with Metadata Visuals colours and icons">

<img src="assets/User%20Guide%20Images/screenshot-10-folder-context-menu.png" alt="Metadata Visuals File Explorer folder context menu">

<em>The selected File Explorer field supplies note-name and icon visuals; enabled folders use the same source field.</em>

</div>

The File Explorer can show coloured names and icons. Its folder menu enables or disables smart-folder behaviour and provides bulk updates.

### 7.2 Folder behaviour

Enable a folder from its File Explorer context menu, then turn on **Colour enabled folders**. Folder colouring uses the selected File Explorer field and compatible folder-targeted rules. A Smart Folder recognises an Editing Status-style group only when it includes `To Do`, `In Progress`, and `Done` labels. It evaluates matching descendant notes: all To Do notes produce To Do, all Done notes produce Done, and any explicit In Progress note—or a mix of To Do and Done—produces In Progress. Folder notes and direct-child Dashboard notes are excluded so a folder’s summary note does not colour the folder itself.

Smart Folders use the same first-match rule precedence and case-insensitive field matching as the rest of Metadata Visuals. Disable a folder again from the same context menu when it should return to native File Explorer behaviour.

### 7.3 Bulk updates

The File Explorer **Metadata Visuals** submenu can apply a group’s values to selected notes and folders. It writes the raw metadata value, not its colour, icon, or emoji. A selected folder applies the value to descendant markdown notes. Use this deliberately: bulk update is the feature that changes frontmatter.

## 8. Obsidian Bases

### 8.1 Overview and enabling Bases

Turn on **Colour properties in Bases** to extend existing rules into native Bases. No Base-specific duplicate rules are needed. Metadata Visuals colours only a safely resolved value; it does not alter Base layout, card backgrounds, filenames, property labels, or controls.

### 8.2 Table view

Native Table view is supported for compatible `note.<field>` properties. Colours survive normal sorting, filtering, live metadata/rule updates, and large/virtualised Bases. Embedded Tables use the same rules.

<div align="center">

<img src="assets/User%20Guide%20Images/metadata-visuals-07-bases-table.png" alt="Obsidian Bases Table with property-specific Metadata Visuals colours">

<em>Bases rules are applied by property and value, not by visible text alone.</em>

</div>

`Complete` is green under Status and `Review` is orange under Status. The Draft row shows property-specific matching: Status / `Draft` is red, Stage / `Draft` is blue, and publication-state / `Draft` is purple.

### 8.3 Card view

Native Card view is supported. Property labels remain native; only compatible value text receives the configured colour. Cards retain their native background, spacing, title, and controls. Scrolling/recycled cards re-evaluate their current field and value.

<div align="center">

<img src="assets/User%20Guide%20Images/metadata-visuals-08-bases-card.png" alt="Obsidian Bases Card view with property-specific Metadata Visuals colours">

<em>Card view colours values only; labels and card presentation remain native to Obsidian.</em>

</div>

The same visible value can use different colours in different properties. In the Draft card, Status / `Draft` is red, Stage / `Draft` is blue, and publication-state / `Draft` is purple. Unmatched values such as Editing and Finished remain native.

### 8.4 Embedded Bases and multiple Bases

Standard Obsidian Base embeds, such as `![[Example.base]]`, are supported in Reading view when they use Table or Card view. Multiple visible Base instances are supported and each refreshes independently as it renders, scrolls, filters, or changes view.

<div align="center">

<img src="assets/User%20Guide%20Images/metadata-visuals-09-embedded-base.png" alt="Embedded Obsidian Base in Reading view with Metadata Visuals colours">

<em>Embedded Bases reuse the same rules and property-specific colours as standalone Bases.</em>

</div>

An embedded Base is rendered inside a Markdown note rather than opened as a standalone `.base` file. It still resolves Status / `Draft`, Stage / `Draft`, and publication-state / `Draft` independently; no separate embedded-Base configuration is required.

<div align="center">

<img src="assets/User%20Guide%20Images/metadata-visuals-10-bases-toggle.png" alt="Metadata Visuals settings with Colour properties in Bases enabled">

<em>This global setting enables or removes Bases colouring while reusing existing rules.</em>

</div>

With **Colour properties in Bases** enabled, compatible Table and Card values use existing rules. Turning it off restores their native appearance without changing or deleting those rules.

### 8.5 Sorting, filtering, and large Bases

Sorting, filtering, and virtualised rendering do not change what a rule means. Values are re-evaluated when visible content changes, so a row/card continues to use its own field/value rule rather than inheriting a neighbour’s colour.

<div align="center">

<img src="assets/User%20Guide%20Images/metadata-visuals-12-bases-sorting-filtering.png" alt="Obsidian Bases Table with active filtering and preserved Metadata Visuals colours">

<em>Changing a Base’s order or filter does not change the rule used for a visible value.</em>

</div>

After filtering, Complete remains green under Status; Draft remains red under Status, blue under Stage, and purple under publication-state; and Review remains orange. Editing and Finished remain native.

<div align="center">

<img src="assets/User%20Guide%20Images/metadata-visuals-13-multiple-or-large-bases.png" alt="Large Obsidian Bases Table with repeated property-specific Metadata Visuals colours">

<em>Metadata Visuals refreshes each visible compatible Base as it renders.</em>

</div>

This 35-result Table shows that colouring is not limited to a small example. Repeated Complete, Draft, and Review records retain their correct Status colours; Draft remains blue under Stage and purple under publication-state; Editing and Finished remain native.

### 8.6 Unsupported List view

Native Bases **List view is intentionally unsupported**. Obsidian does not expose reliable property identity for each rendered List value, so Metadata Visuals leaves List values native rather than risk treating every `Draft` as a Status value.

<div align="center">

<img src="assets/User%20Guide%20Images/metadata-visuals-11-list-view-limitation.png" alt="Obsidian Bases List view retaining native value colours">

<em>List view remains native because displayed values cannot be mapped safely to individual fields.</em>

</div>

Values that are coloured in Table and Card views remain native in List view. The three Draft values shown cannot safely be identified as Status, Stage, or publication-state, so Metadata Visuals does not guess which rule to apply.

### 8.7 Unsupported or ambiguous property types

Bases integration supports compatible `note.<field>` properties only. It does not style `file.*` properties or `formula.*` properties. Multi-value/list renderings remain native when Metadata Visuals cannot isolate exactly one safe value target. This prevents a colour intended for one token from being applied to an entire mixed value.

### 8.8 Property isolation example

Use separate groups if different fields share a vocabulary:

| Field | Value | Example colour |
| --- | --- | --- |
| status | Draft | Red |
| stage | Draft | Blue |
| publication-state | Draft | Purple |

This works in supported Table and Card views because matching always considers the field **and** the value.

## 9. Practical workflows

### 9.1 Manuscript progress

Use `status` for Draft, Review, and Complete. Choose it as the File Explorer field when those states should drive note names/icons and optionally enabled folders. Use `stage` for a separate production dimension that can still colour Properties and Bases.

### 9.2 Project priority

Create an `importance` group with values such as Critical, Major, and Minor. It can colour note Properties and Bases even if `status` remains the selected File Explorer field.

### 9.3 Publication tracking

Use `publication-state` alongside status and stage. A Base can then show several independent signals without conflating equal text values.

## 10. Troubleshooting

### 10.1 I cannot find a field in Add rule

The field must be known from note frontmatter or imported local definitions. Create it in a note, reopen settings, or confirm the expected local field definition source is available.

### 10.2 Add rule or Add label is not doing what I expect

Use **Add rule** only for a field that does not yet have a group. Expand an existing group and use **Add label** to add a missing value. A blank new label deliberately matches nothing until its Value is filled in.

### 10.3 A normal note Property is not coloured

Check that **Colour note metadata** is on, the note has the configured field/value, and the value matches after leading-status-emoji normalisation. The visible Properties panel must be showing the relevant note.

### 10.4 A File Explorer note or folder is not coloured

Check that the right field is selected in **File Explorer field**. For folders, also confirm **Colour enabled folders** is on and the folder was enabled from **Metadata Visuals → Enable smart folder rule**. File Explorer uses only the selected group.

### 10.5 A Base value is not coloured

Check these in order:

1. **Colour properties in Bases** is enabled.
2. The Base is in Table or Card view, not List view.
3. The property is a compatible `note.<field>` property, not `file.*` or `formula.*`.
4. A field/value rule exists for the visible value.
5. The rendering is not an ambiguous multi-value/list value.

### 10.6 Why are two Draft values different colours?

That is expected when they belong to different properties. `status: Draft`, `stage: Draft`, and `publication-state: Draft` are matched against separate groups, so they may be red, blue, and purple respectively.

### 10.7 Visuals seem stale after a change

Rule and metadata changes refresh supported views automatically. If Obsidian has not yet redrawn a pane, switch away and back, change the Base view, or reload the plugin. If the issue persists, capture the field, value, view type, and a screenshot before reporting it.

### 10.8 Theme considerations

Metadata Visuals only supplies the configured colour; themes can affect spacing, contrast, and native control appearance. Test important colours in your active light/dark theme and choose colours with sufficient contrast.

## 11. Limitations

- Bases List view remains intentionally uncoloured.
- Bases `file.*` and `formula.*` properties are not styled.
- Ambiguous multi-value/list renderings may remain native.
- Native Bases presentation can change with Obsidian updates; Metadata Visuals supports the currently compatible native Table/Card structures.
- Metadata Visuals does not add colours, icons, or emoji to frontmatter. Bulk update is the explicit exception because it writes the raw selected value.

## 12. Reporting bugs and requesting features

Use the settings footer or these project links:

- [Report a bug](https://github.com/anthonyfitzpatrick/obsidian-metadata-visuals/issues/new?template=bug_report.yml&title=%5BBug%20report%5D%3A%20)
- [Request a feature](https://github.com/anthonyfitzpatrick/obsidian-metadata-visuals/issues/new?template=feature_request.yml&title=%5BFeature%20request%5D%3A%20)
- [Project website](https://wolf359.app/metadata-visuals/)

Include your Obsidian version, plugin version, the affected surface (Properties, File Explorer, Table, Card, or embedded Base), the field/value rule, and screenshots where possible. Do not include private note paths unless they are essential.

<div align="center">

<img src="assets/User%20Guide%20Images/metadata-visuals-14-plugin-info.png" alt="Metadata Visuals settings footer with support and feedback links">

<em>The settings footer provides the project’s support and feedback links.</em>

</div>

The information card links to bug reporting, feature requests, the project and author sites, and development support. It also displays the plugin version for issue reports.

## 13. Quick reference

| Need | Use |
| --- | --- |
| Create a field group | Top-level **Add rule** |
| Add a value to an existing field | Expanded group **Add label** |
| Colour normal Properties | **Colour note metadata** |
| Colour supported Bases | **Colour properties in Bases** |
| Choose File Explorer source field | **File Explorer field** |
| Colour an enabled folder | **Colour enabled folders** plus folder context-menu enablement |
| Remove one value | Row **Del** |
| Remove an entire field group | Group **Delete rule** |
