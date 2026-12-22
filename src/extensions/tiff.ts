import { DecodedImageComponent } from "src/abstractions/decodedImageComponent";
import { ExtensionComponent } from "src/extensionComponent";
import { ExtensionView } from "src/extensionView";

export const VIEW_TYPE_TIFF = "extended-file-support-tiff";

export class TIFFComponent extends DecodedImageComponent {
	protected readonly format = "tiff";
}

export class TIFFView extends ExtensionView<TIFFComponent> {
	getIcon(): string {
		return "image";
	}

	getComponent(): new (...args: ConstructorParameters<typeof ExtensionComponent>) => TIFFComponent {
		return TIFFComponent;
	}

	getViewType(): string {
		return VIEW_TYPE_TIFF;
	}
}
