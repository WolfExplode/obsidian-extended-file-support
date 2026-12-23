import { DecodedImageComponent } from "src/abstractions/decodedImageComponent";
import { ExtensionComponent } from "src/extensionComponent";
import { ExtensionView } from "src/extensionView";

export const VIEW_TYPE_JXL = "extended-file-support-jxl";

export class JXLComponent extends DecodedImageComponent {
	protected readonly format = "jxl";
}

export class JXLView extends ExtensionView<JXLComponent> {
	getIcon(): string {
		return "image";
	}

	getComponent(): new (...args: ConstructorParameters<typeof ExtensionComponent>) => JXLComponent {
		return JXLComponent;
	}

	getViewType(): string {
		return VIEW_TYPE_JXL;
	}
}
