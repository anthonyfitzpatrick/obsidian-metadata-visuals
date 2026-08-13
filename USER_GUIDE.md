<p align="center">
  <img src="assets/icon.svg" alt="Metadata Visuals logo" width="96" height="96">
</p>

# Metadata Visuals User Guide

Metadata Visuals turns frontmatter properties into consistent visual labels while keeping the stored metadata clean. One rule can colour a value in normal note Properties, the File Explorer, enabled folders, and compatible native Obsidian Bases views.

This guide is the detailed companion to the [README](README.md). Existing screenshots are used where they still accurately teach the current feature. Detailed numbered capture locations remain only for newer or materially changed UI.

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

### Screenshot 01 — Main Metadata Visuals settings overview

![Metadata Visuals settings showing global display settings, Rules, and expanded label groups](assets/User%20Guide%20Images/metadata-visuals-01-settings-overview.png)

**Caption:** _Global display settings choose where existing rules appear; expanded groups show the labels that define each field/value visual._

**What this screenshot shows:** The four global settings are visible above the Rules area. The expanded `status` and `stage` groups also show the label count, editable rule rows, and the group-local **Add label** action.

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

### Screenshot 02 — Creating a new rule group

![Metadata Visuals Rules header with the field selector and Add rule button](assets/User%20Guide%20Images/screenshot-02-add-rule-header.png)

**Caption:** _Add rule creates a group for a metadata field; it does not add a value to an existing group._

**What this screenshot shows:** The field selector and **Add rule** button remain the entry point for a new group. The screenshot is intentionally focused on those controls; the current global settings above the Rules area are documented in Screenshot 01.

### Screenshot 03 — Expanded rule group and label controls

![Expanded status rule group with three labels, editable rows, Delete rule, and Add label](assets/User%20Guide%20Images/metadata-visuals-03-expanded-rule-group.png)

**Caption:** _An expanded group keeps all labels for one field together._

**What this screenshot shows:** The `status` header shows its three-label count above editable rows for Complete, Review, and Draft. Each row is one metadata value/label. Use **Drag** to reorder labels, **Value** to set the frontmatter value that is matched, **Shape** to choose the File Explorer icon shape, and **Colour** to select the rule’s visual colour. **Icon** controls whether the File Explorer icon is shown, while **Name** controls whether the File Explorer note/folder name is coloured or left native. **Target** limits File Explorer/folder behaviour to Notes, Folders, or Both; **Preview** combines the current shape, colour, icon, and name choices; and **Del** removes only that label. **Delete rule** removes the entire field group, whereas the group-local **Add label** button appends one new value row only to `status`.

## 4. Creating and maintaining rules

### 4.1 Creating a rule group

Choose a known field in the top-level selector and select **Add rule**. Metadata Visuals uses known values from frontmatter and any imported local definitions to populate initial labels. The selector stays blank until you choose a field; **Add rule** is disabled until then.

### 4.2 Adding a label

**Add rule** and **Add label** solve different jobs:

- **Add rule** creates a group for a new field.
- **Add label** appends a blank, editable label to the expanded group you are viewing.

For example, if `status` has Complete and Review, expand it, select **Add label**, enter `Draft`, and configure its colour. The count immediately changes from `2 labels` to `3 labels`. A new blank label is safe: it does not match empty or missing metadata until you enter a non-empty value.

### Screenshot 04 — Add label workflow

**Before — existing group with two labels**

![Status group with two labels, Complete and Review, and Add label visible](assets/User%20Guide%20Images/metadata-visuals-04-add-label-before.png)

**After — Draft added as a third label**

![Status group with three labels, including Draft configured red, and Add label visible](assets/User%20Guide%20Images/metadata-visuals-04-add-label-after.png)

_Add label adds a new editable value to an existing field group without recreating the group._

**What this screenshot shows:** The `status` group starts with Complete and Review. Selecting **Add label** creates a third editable row in the same group. After entering Draft and configuring its visual settings, the group contains three labels while the existing Complete and Review rules remain unchanged.

### 4.3 Editing, reordering, and deleting labels

Edit the Value or any visual control directly in the row. Drag a row by **Drag** to change the group’s order. Use **Del** to delete only that value. Both deletion and reordering save immediately; deleting a new blank row leaves no placeholder behind. Duplicate values follow the existing rule order, so avoid duplicates unless you intentionally need that behaviour.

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

With **Colour note metadata** enabled, Metadata Visuals matches the Property’s field and value against configured rules and colours the matching visible value. A rule for another field does not take over merely because the same text appears elsewhere.

Leading status emoji are ignored for matching. For compatibility, `To Do` and `🔴 To Do` are treated as the same value. The stored metadata is not rewritten merely for colouring.

### Screenshot 05 — Normal note Properties colouring

![Normal Obsidian Properties with coloured Metadata Visuals values for Country, Editing Status, and Importance](assets/User%20Guide%20Images/screenshot-08-properties-colouring.png)

**Caption:** _Normal note Properties use the same field/value rules as the rest of Metadata Visuals._

**What this screenshot shows:** Several matching values are coloured while their Property names remain native. The image demonstrates that a value is matched with its own field rather than every occurrence of similar visible text.

### 6.2 Live changes

Changing frontmatter, a rule value, or a rule colour refreshes visible Properties through the normal settings lifecycle. If a value is unmatched, Metadata Visuals removes its own colour rather than leaving a stale result.

## 7. File Explorer and folders

### 7.1 Selecting and applying the field

Choose the group in **File Explorer field**. For a matching markdown note, the rule can show its Shape as an icon and colour the note name according to the row’s **Icon** and **Name** controls. Only rules from that selected field are used here; Properties and Bases can still use all groups.

### Screenshot 06 — File Explorer colouring and folder controls

![File Explorer notes and folder coloured with Metadata Visuals icons and names](assets/User%20Guide%20Images/screenshot-09-smart-folder-inheritance.png)

![Metadata Visuals folder context menu with smart-folder and bulk-update actions](assets/User%20Guide%20Images/screenshot-10-folder-context-menu.png)

**Caption:** _The selected File Explorer field supplies note-name and icon visuals; enabled folders use the same source field._

**What this screenshot shows:** The first image shows File Explorer rows carrying coloured names and icons. The second shows the folder-level Metadata Visuals menu used to enable or disable smart-folder behaviour and access bulk updates. These behaviours remain relevant even though their global configuration is now in the settings shown by Screenshot 01.

### 7.2 Folder behaviour

Enable a folder from its File Explorer context menu, then turn on **Colour enabled folders**. Folder colouring uses the selected File Explorer field and its compatible folder-targeted rules. For recognised Editing Status workflows, enabled folders can inherit an aggregate status from descendant notes; a folder itself can be disabled again from the same context menu.

### 7.3 Bulk updates

The File Explorer **Metadata Visuals** submenu can apply a group’s values to selected notes and folders. It writes the raw metadata value, not its colour, icon, or emoji. A selected folder applies the value to descendant markdown notes. Use this deliberately: bulk update is the feature that changes frontmatter.

## 8. Obsidian Bases

### 8.1 Overview and enabling Bases

Turn on **Colour properties in Bases** to extend existing rules into native Bases. No Base-specific duplicate rules are needed. Metadata Visuals colours only a safely resolved value; it does not alter Base layout, card backgrounds, filenames, property labels, or controls.

### 8.2 Table view

Native Table view is supported for compatible `note.<field>` properties. Colours survive normal sorting, filtering, live metadata/rule updates, and large/virtualised Bases. Embedded Tables use the same rules.

### Screenshot 07 — Bases Table

![Native Obsidian Base Table showing property-specific Metadata Visuals colours](assets/User%20Guide%20Images/metadata-visuals-07-bases-table.png)

**Caption:**
_Metadata Visuals applies each Bases rule by property field and value, not by visible text alone._

**What this screenshot shows:**
The three-row example demonstrates property-specific matching clearly. `Complete` is green under Status and `Review` is orange under Status. Most importantly, the `Draft` row contains the same visible value in three different properties: Status / `Draft` is red, Stage / `Draft` is blue, and publication-state / `Draft` is purple. Metadata Visuals therefore resolves both the property field and its value rather than colouring every occurrence of the word `Draft` identically.

### 8.3 Card view

Native Card view is supported. Property labels remain native; only compatible value text receives the configured colour. Cards retain their native background, spacing, title, and controls. Scrolling/recycled cards re-evaluate their current field and value.

### Screenshot 08 — Bases Card

![Native Obsidian Bases Card view showing property-specific Metadata Visuals colours](assets/User%20Guide%20Images/metadata-visuals-08-bases-card.png)

**Caption:** _Card view colours values only; labels and card presentation stay native to Obsidian._

**What this screenshot shows:** The same visible value can use different colours when it belongs to different properties. In the Draft card, `Status / Draft` is red, `Stage / Draft` is blue, and `publication-state / Draft` is purple. `Complete` is green under Status and `Review` is orange under Status. Unmatched values such as `Editing` and `Finished` retain Obsidian's native styling. Property labels, card backgrounds, spacing, titles, and other Card UI remain native.

### 8.4 Embedded Bases and multiple Bases

Standard Obsidian Base embeds, such as `![[Example.base]]`, are supported in Reading view when they use Table or Card view. Multiple visible Base instances are supported and each refreshes independently as it renders, scrolls, filters, or changes view.

### Screenshot 09 — Embedded Base

![Embedded Obsidian Base using Metadata Visuals property-specific colours](assets/User%20Guide%20Images/metadata-visuals-09-embedded-base.png)

**Caption:** _Embedded Bases reuse the same rules and property-specific colours as standalone Bases._

**What this screenshot shows:** The Base is rendered inside a normal Markdown note rather than opened as a standalone `.base` file. Metadata Visuals still resolves each property independently, so `Status / Draft` is red, `Stage / Draft` is blue, and `publication-state / Draft` is purple. No separate rule destination or embedded-Base configuration is required.

### Screenshot 10 — Bases toggle

![Metadata Visuals settings with Colour properties in Bases enabled](assets/User%20Guide%20Images/metadata-visuals-10-bases-toggle.png)

**Caption:** _This global setting enables or removes Bases colouring while reusing the same Metadata Visuals rules._

**What this screenshot shows:** With **Colour properties in Bases** enabled, compatible Table and Card values use the colours defined by existing Metadata Visuals rules. Turning it off removes Metadata Visuals colouring from Bases and restores their native appearance without changing or deleting the rules.

### 8.5 Sorting, filtering, and large Bases

Sorting, filtering, and virtualised rendering do not change what a rule means. Values are re-evaluated when visible content changes, so a row/card continues to use its own field/value rule rather than inheriting a neighbour’s colour.

### 8.6 Unsupported List view

Native Bases **List view is intentionally unsupported**. Obsidian does not expose reliable property identity for each rendered List value, so Metadata Visuals leaves List values native rather than risk treating every `Draft` as a Status value.

### Screenshot 11 — List limitation

![Native Obsidian Bases List view intentionally retaining native value colours](assets/User%20Guide%20Images/metadata-visuals-11-list-view-limitation.png)

**Caption:** _List view remains native by design because its displayed values cannot be mapped safely to individual fields._

**What this screenshot shows:** Values that receive Metadata Visuals colours in supported Table and Card views remain in Obsidian's native appearance in List view. The `Draft` record is the clearest example: its three visible `Draft` values remain native rather than receiving the red Status, blue Stage, and purple publication-state colours shown in supported views. This is an intentional correctness safeguard, not a broken toggle or rendering failure. Without reliable per-value property identity, Metadata Visuals avoids guessing which rule should apply.

### Screenshot 12 — Bases sorting/filtering

![Native Obsidian Bases Table with active filtering and correctly preserved Metadata Visuals colours](assets/User%20Guide%20Images/metadata-visuals-12-bases-sorting-filtering.png)

**Caption:** _Changing a Base’s order or filter does not change the property/value rule used for a visible result._

**What this screenshot shows:** The Base has an active filter while supported property values retain their correct Metadata Visuals colours. `Status / Complete` remains green, `Status / Draft` remains red, `Stage / Draft` remains blue, `publication-state / Draft` remains purple, and `Status / Review` remains orange. Unmatched values such as `Editing` and `Finished` stay native. The colours follow each currently rendered property/value pair after filtering rather than a row’s original position or screen location.

### Screenshot 13 — Multiple/large Bases

![Large native Obsidian Bases Table showing repeated property-specific Metadata Visuals colours](assets/User%20Guide%20Images/metadata-visuals-13-multiple-or-large-bases.png)

**Caption:** _Metadata Visuals refreshes each visible compatible Base as it renders._

**What this screenshot shows:** A 35-result native Table demonstrates that Bases colouring is not limited to a small standalone example. Repeated Complete, Draft, and Review records retain their correct Status colours, while Draft under Stage remains blue and Draft under publication-state remains purple. Unmatched values such as Editing and Finished remain native. This demonstrates that visible results continue to be evaluated according to their own property and value as a larger Base is rendered.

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

### Screenshot 14 — Settings footer

![Metadata Visuals settings footer showing project support and feedback links](assets/User%20Guide%20Images/metadata-visuals-14-plugin-info.png)

**Caption:** _The settings footer provides the project’s support and feedback links._

**What this screenshot shows:** The Metadata Visuals information card provides direct routes for reporting bugs, requesting features, visiting the project and author sites, and supporting development. The plugin version is also visible, making it easier for users to identify the version they are reporting an issue against.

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

The existing assets in `assets/User Guide Images/` are retained for reference. Images restored above still match the feature they demonstrate; images showing removed per-rule destination toggles or pre-Bases settings remain intentionally unembedded. Capture the remaining numbered gaps with the current UI rather than relying on those outdated controls.
