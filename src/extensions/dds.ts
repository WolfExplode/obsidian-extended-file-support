import { DecodedImageComponent } from "src/abstractions/decodedImageComponent";
import { UNSUPPORTED_DDS } from "src/decoding/ddsDecode";
import { ExtensionComponent } from "src/extensionComponent";
import { ExtensionView } from "src/extensionView";

export const VIEW_TYPE_DDS = "extended-file-support-dds";

export class DDSComponent extends DecodedImageComponent {
	protected readonly format = "dds";

	async loadFile(): Promise<void> {
		try {
			await super.loadFile();
		} catch (err) {
			if (!(err instanceof Error) || err.message !== UNSUPPORTED_DDS) throw err;
			this.contentEl.empty();
			this.contentEl.removeClass("extended-file-loading");
			this.contentEl.createEl("i", { text: `Could not load ${this.file.path}, this DDS compression format is not supported.` });
		}
	}
}

export class DDSView extends ExtensionView<DDSComponent> {
	getIcon(): string {
		return "image";
	}

	getComponent(): new (...args: ConstructorParameters<typeof ExtensionComponent>) => DDSComponent {
		return DDSComponent;
	}

	getViewType(): string {
		return VIEW_TYPE_DDS;
	}
}
