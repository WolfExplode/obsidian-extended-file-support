import { AltTextParsed, ExtensionComponent } from "src/extensionComponent";
import { ExtensionView } from "src/extensionView";
import { readPureRefPreview } from "src/decoding/pureRefPreview";

export const VIEW_TYPE_PUR = "extended-file-support-pur";

export class PURComponent extends ExtensionComponent {
	private objectURL?: string;

	parseLinkText(_: AltTextParsed): void { }

	async loadFile(): Promise<void> {
		const PUR_resource = this.plugin.app.vault.getResourcePath(this.file);
		const response = await fetch(PUR_resource);

		const preview = response.body && await readPureRefPreview(response.body);
		if (preview) {
			const image_blob = new Blob([preview.data], { type: preview.mimeType });
			this.objectURL = URL.createObjectURL(image_blob);
		}

		if (this.objectURL) {
			const image = new Image();
			image.alt = this.file.name;

			if (this.width) {
				image.width = this.width;
			}
			if (this.height) {
				image.height = this.height;
			}

			// Wait on the classic load/error events rather than image.decode(): decode()'s
			// promise is tied to compositor/paint scheduling and can stall for a very long
			// time when the window isn't actively painting, while load/error fire immediately.
			const loaded = new Promise<void>((resolve) => {
				image.addEventListener("load", () => resolve(), { once: true });
				image.addEventListener("error", () => {
					console.error(`Failed to load image for ${this.file.path}.`);
					resolve();
				}, { once: true });
			});
			image.src = this.objectURL;

			this.contentEl.empty();
			this.contentEl.removeClass("extended-file-loading");
			this.contentEl.addClasses(["media-embed", "image-embed"]);
			this.contentEl.append(image);

			await loaded;
		} else {
			this.contentEl.empty();
			this.contentEl.createEl("i", { text: `Could not load ${this.file.path}` });
		}
	}

	cleanup(): void {
		if (this.objectURL) {
			URL.revokeObjectURL(this.objectURL);
			this.objectURL = undefined;
		}
	}
}

export class PURView extends ExtensionView<PURComponent> {
	getIcon(): string {
		return "image";
	}

	getComponent(): new (...args: ConstructorParameters<typeof ExtensionComponent>) => PURComponent {
		return PURComponent;
	}

	getViewType(): string {
		return VIEW_TYPE_PUR;
	}
}
