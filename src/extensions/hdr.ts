import { DecodedImageComponent } from "src/abstractions/decodedImageComponent";
import { ExtensionComponent } from "src/extensionComponent";
import { ExtensionView } from "src/extensionView";

export const VIEW_TYPE_HDR = "extended-file-support-hdr";

export class HDRComponent extends DecodedImageComponent {
	protected readonly format = "hdr";
}

export class HDRView extends ExtensionView<HDRComponent> {
	getIcon(): string {
		return "image";
	}

	getComponent(): new (...args: ConstructorParameters<typeof ExtensionComponent>) => HDRComponent {
		return HDRComponent;
	}

	getViewType(): string {
		return VIEW_TYPE_HDR;
	}
}
