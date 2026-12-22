import { DecodedImageComponent } from "src/abstractions/decodedImageComponent";
import { ExtensionComponent } from "src/extensionComponent";
import { ExtensionView } from "src/extensionView";

export const VIEW_TYPE_TGA = "extended-file-support-tga";

export class TGAComponent extends DecodedImageComponent {
	protected readonly format = "tga";
}

export class TGAView extends ExtensionView<TGAComponent> {
	getIcon(): string {
		return "image";
	}

	getComponent(): new (...args: ConstructorParameters<typeof ExtensionComponent>) => TGAComponent {
		return TGAComponent;
	}

	getViewType(): string {
		return VIEW_TYPE_TGA;
	}
}
