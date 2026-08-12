import type { App } from 'obsidian';

import { MetadataVisualRule } from '../../types';
import { metadataRuleFieldsMatch, metadataRuleValueMatches } from '../../services/metadata-rule-values';
import { BasesDomAdapter } from './bases-dom-adapter';

const BASES_COLOUR_CLASS = 'metadata-visuals-bases-coloured';
const REFRESH_DELAY_MS = 50;

interface AppliedStyle {
	appliedColor: string;
	previousColor: string;
}

/**
 * Applies existing Metadata Visuals property colours to native Bases table and
 * card values. Native views virtualize their rows, so added DOM subtrees are
 * processed incrementally while settings changes use an explicit full refresh.
 */
export class BasesPropertiesRenderer {
	private readonly adapter = new BasesDomAdapter();
	private readonly appliedStyles = new WeakMap<HTMLElement, AppliedStyle>();
	private readonly styledElements = new Set<HTMLElement>();
	private readonly pendingRoots = new Set<HTMLElement>();
	private mutationObserver: MutationObserver | null = null;
	private refreshTimer: number | null = null;
	private active = false;

	constructor(
		private readonly app: App,
		private readonly getRules: () => MetadataVisualRule[],
		private readonly getColourBases: () => boolean,
	) {}

	/** Starts observing native Bases DOM updates when the feature is enabled. */
	start(): void {
		if (!this.getColourBases() || this.mutationObserver) {
			return;
		}
		this.active = true;

		this.mutationObserver = new MutationObserver((mutations) => {
			if (!this.active) {
				return;
			}

			for (const mutation of mutations) {
				this.collectContainingProperty(mutation.target);
				for (const addedNode of Array.from(mutation.addedNodes)) {
					this.collectAddedNode(addedNode);
				}
				for (const removedNode of Array.from(mutation.removedNodes)) {
					this.releaseRemovedNode(removedNode);
				}
			}

			this.schedulePendingRefresh();
		});

		this.mutationObserver.observe(this.app.workspace.containerEl, {
		attributeFilter: [
			'data-property',
			'data-property-type',
		],
		attributes: true,
			childList: true,
			subtree: true,
		});
	}

	/** Applies the current rules to every currently visible supported Base value. */
	refresh(): void {
		if (!this.getColourBases()) {
			this.clearAll();
			return;
		}

		this.start();
		this.pendingRoots.clear();
		this.refreshRoot(this.app.workspace.containerEl);
	}

	/** Reconciles observation and styles after the Bases toggle changes. */
	syncEnabledState(): void {
		if (this.getColourBases()) {
			this.start();
			this.refresh();
			return;
		}

		this.stop();
	}

	/** Stops DOM observation and restores every inline colour owned by this renderer. */
	stop(): void {
		this.active = false;
		this.mutationObserver?.disconnect();
		this.mutationObserver = null;
		this.clearAll();
	}

	/** Queues the current property when a value subtree changes in place. */
	private collectContainingProperty(node: Node): void {
		const containingContainer = this.adapter.getContainingPropertyContainer(node);
		if (containingContainer) {
			this.pendingRoots.add(containingContainer);
		}
	}

	/** Queues a newly rendered virtualized row/card without scanning its parent. */
	private collectAddedNode(node: Node): void {
		this.collectContainingProperty(node);
		if (node.nodeType === Node.ELEMENT_NODE) {
			this.pendingRoots.add(node as HTMLElement);
		}
	}

	/** Releases references to virtualized nodes that the native view discarded. */
	private releaseRemovedNode(node: Node): void {
		if (node.nodeType === Node.ELEMENT_NODE) {
			this.clearWithin(node as HTMLElement);
		}
	}

	private schedulePendingRefresh(): void {
		if (this.pendingRoots.size === 0 || this.refreshTimer !== null) {
			return;
		}

		this.refreshTimer = window.setTimeout(() => {
			this.refreshTimer = null;
			const roots = Array.from(this.pendingRoots);
			this.pendingRoots.clear();

			if (!this.active || !this.getColourBases()) {
				return;
			}

			for (const root of roots) {
				if (root.isConnected) {
					this.refreshRoot(root);
				}
			}
		}, REFRESH_DELAY_MS);
	}

	private refreshRoot(root: HTMLElement): void {
		const containers = this.adapter.getPropertyContainers(root);

		for (const container of containers) {
			this.clearWithin(container);

			const target = this.adapter.resolvePropertyTarget(container);
			if (!target) {
				continue;
			}

			const value = target.valueEl.textContent ?? '';
			const rule = this.findMatchingRule(target.field, value);
			if (rule) {
				this.applyColour(target.valueEl, rule.color);
			}
		}
	}

	private findMatchingRule(field: string, value: string): MetadataVisualRule | null {
		for (const rule of this.getRules()) {
			if (!metadataRuleFieldsMatch(rule.field, field) || rule.value.trim() === '') {
				continue;
			}

			if (metadataRuleValueMatches(value, rule.value)) {
				return rule;
			}
		}

		return null;
	}

	private applyColour(element: HTMLElement, color: string): void {
		const existingStyle = this.appliedStyles.get(element);

		if (!existingStyle) {
			this.appliedStyles.set(element, {
				appliedColor: '',
				previousColor: element.style.color,
			});
			this.styledElements.add(element);
		}

		element.addClass(BASES_COLOUR_CLASS);
		element.style.color = color;
		const appliedStyle = this.appliedStyles.get(element);
		if (appliedStyle) {
			// CSSOM serializes colours (for example, hex to rgb). Retain that exact
			// value so ownership checks remain valid when a virtualized element is reused.
			appliedStyle.appliedColor = element.style.color;
		}
	}

	private clearWithin(root: HTMLElement): void {
		for (const element of this.styledElements) {
			if (root.contains(element)) {
				this.restoreColour(element);
			}
		}
	}

	private clearAll(): void {
		if (this.refreshTimer !== null) {
			window.clearTimeout(this.refreshTimer);
			this.refreshTimer = null;
		}

		this.pendingRoots.clear();
		for (const element of this.styledElements) {
			this.restoreColour(element);
		}
	}

	private restoreColour(element: HTMLElement): void {
		const appliedStyle = this.appliedStyles.get(element);
		if (!appliedStyle) {
			return;
		}

		if (element.style.color === appliedStyle.appliedColor) {
			element.style.color = appliedStyle.previousColor;
		}
		element.removeClass(BASES_COLOUR_CLASS);
		this.appliedStyles.delete(element);
		this.styledElements.delete(element);
	}
}
