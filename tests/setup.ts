Object.defineProperties(HTMLElement.prototype, {
	addClass: {
		value(this: HTMLElement, className: string): void {
			this.classList.add(className);
		},
	},
	removeClass: {
		value(this: HTMLElement, className: string): void {
			this.classList.remove(className);
		},
	},
	hasClass: {
		value(this: HTMLElement, className: string): boolean {
			return this.classList.contains(className);
		},
	},
	getAttr: {
		value(this: HTMLElement, attributeName: string): string | null {
			return this.getAttribute(attributeName);
		},
	},
	findAll: {
		value(this: HTMLElement, selector: string): HTMLElement[] {
			return Array.from(this.querySelectorAll<HTMLElement>(selector));
		},
	},
	createSpan: {
		value(this: HTMLElement, options: { cls?: string; attr?: Record<string, string> } = {}): HTMLElement {
			const span = document.createElement('span');
			if (options.cls) {
				span.className = options.cls;
			}
			for (const [name, value] of Object.entries(options.attr ?? {})) {
				span.setAttribute(name, value);
			}
			this.append(span);
			return span;
		},
	},
	instanceOf: {
		value(this: HTMLElement, constructor: typeof HTMLElement): boolean {
			return this instanceof constructor;
		},
	},
});
