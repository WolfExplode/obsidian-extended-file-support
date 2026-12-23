import { AltTextParsed, ExtensionComponent } from "src/extensionComponent";
import { ExtensionView } from "src/extensionView";
import type { ModelFormat, ModelOptions } from './modelScene';
import type { ModelHandle } from './modelWorkerService';

export const VIEW_TYPE_OBJ = "extended-file-support-obj";

export abstract class ThreeJSComponent extends ExtensionComponent {
	protected abstract readonly format: ModelFormat;
	private spin: boolean;
	private camLookAt: [number, number, number];
	private camPos: [number, number, number];
	private model?: ModelHandle;
	private generation = 0;
	private resizeObserver?: ResizeObserver;
	private intersectionObserver?: IntersectionObserver;
	private removeVisibilityListener?: () => void;

	parseLinkText(settings: AltTextParsed): void {
		//#region spin
		if (settings["spin"] && settings["spin"].toLowerCase() == "true") {
			this.spin = true;
		} else if (settings["spin"] && settings["spin"].toLowerCase() == "false") {
			this.spin = false
		} else {
			this.spin = this.plugin.settings.animate_3d_objects;
		}
		//#endregion spin

		//#region camLookAt
		let camLookAtValid = false;
		if (settings["camLookAt"]) {
			const [x, y, z] = settings["camLookAt"].split(',');
			if (Number(x) && Number(y) && Number(z)) {
				this.camLookAt = [Number(x), Number(y), Number(z)];
				camLookAtValid = true;
			}
		}

		if (!camLookAtValid) {
			this.camLookAt = [0, 0, 0];
		}
		//#endregion camLookAt

		//#region camPos
		let camPosValid = false;
		if (settings["camPos"]) {
			const [x, y, z] = settings["camPos"].split(',');
			if (Number(x) && Number(y) && Number(z)) {
				this.camPos = [Number(x), Number(y), Number(z)];
				camPosValid = true;
			}
		}
		
		if (!camPosValid) {
			this.camPos = [1, 0.5, 1];
		}
		//#endregion camPos
	}

	async loadFile(): Promise<void> {
		this.cleanup();
		await this.showModel(true);
	}

	private async showModel(inWorker: boolean): Promise<void> {
		const generation = ++this.generation;
		const isCurrent = () => this.generation === generation;
		const doc = this.contentEl.ownerDocument;
		const win = doc.defaultView as Window & typeof globalThis;
		const getSize = () => {
			// Subtract 1 to remove the scrollbar...
			const width = Math.max(1, this.width ?? this.contentEl.innerWidth - 1);
			return { width, height: Math.max(1, this.height ?? width) };
		};

		const canvas = doc.createElement('canvas');
		const { width, height } = getSize();
		const setStyle = (width: number, height: number) => {
			canvas.style.width = `${width}px`;
			canvas.style.height = `${height}px`;
		};
		canvas.width = width;
		canvas.height = height;
		setStyle(width, height);

		this.contentEl.empty();
		this.contentEl.removeClass("extended-file-loading");
		this.contentEl.append(canvas);

		const options: ModelOptions = {
			url: this.plugin.app.vault.getResourcePath(this.file),
			format: this.format,
			width, height,
			spin: this.spin,
			camPos: this.camPos,
			camLookAt: this.camLookAt,
		};
		let model: ModelHandle | null = null;
		if (inWorker) {
			try {
				model = await this.plugin.models.create(canvas, options, () => {
					if (!isCurrent()) return;
					this.cleanup();
					void this.showModel(false);
				});
			} catch (error) {
				console.warn("Extended File Support: 3D worker unavailable.", error);
			}
			if (!isCurrent()) {
				model?.dispose();
				return;
			}
		}
		let handle: ModelHandle;
		if (model) {
			handle = model;
		} else {
			const { ModelScene } = await import('./modelScene');
			if (!isCurrent()) return;
			handle = new ModelScene(canvas, options, win);
		}
		this.model = handle;

		let intersecting = false;
		let visible = false;
		const updateVisibility = () => {
			const next = intersecting && doc.visibilityState === 'visible';
			if (next !== visible) handle.setVisible(visible = next);
		};
		this.intersectionObserver = new win.IntersectionObserver(entries => {
			intersecting = entries.some(entry => entry.isIntersecting && entry.intersectionRect.width > 0 && entry.intersectionRect.height > 0);
			updateVisibility();
		});
		this.intersectionObserver.observe(canvas);
		doc.addEventListener('visibilitychange', updateVisibility);
		this.removeVisibilityListener = () => doc.removeEventListener('visibilitychange', updateVisibility);

		let current = { width, height };
		this.resizeObserver = new win.ResizeObserver(() => {
			const next = getSize();
			if (next.width === current.width && next.height === current.height) return;
			current = next;
			setStyle(next.width, next.height);
			handle.resize(next.width, next.height);
		});
		this.resizeObserver.observe(this.contentEl);
	}

	cleanup(): void {
		this.generation++;
		this.intersectionObserver?.disconnect();
		this.intersectionObserver = undefined;
		this.removeVisibilityListener?.();
		this.removeVisibilityListener = undefined;
		this.resizeObserver?.disconnect();
		this.resizeObserver = undefined;
		this.model?.dispose();
		this.model = undefined;
	}
}

export abstract class ThreeJSView<T extends ThreeJSComponent> extends ExtensionView<T> {
	getIcon(): string {
		return "box";
	}
} 
