import { DecodedImageComponent } from "src/abstractions/decodedImageComponent";
import { ExtensionComponent } from "src/extensionComponent";
import { ExtensionView } from "src/extensionView";

export const VIEW_TYPE_EXR = "extended-file-support-exr";

export class EXRComponent extends DecodedImageComponent {
	protected readonly format = "exr";
}

export class EXRView extends ExtensionView<EXRComponent> {
	getIcon(): string {
		return "image";
	}

	getComponent(): new (...args: ConstructorParameters<typeof ExtensionComponent>) => EXRComponent {
		return EXRComponent;
	}

	getViewType(): string {
		return VIEW_TYPE_EXR;
	}
}
