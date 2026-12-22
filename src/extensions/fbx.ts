import { ThreeJSComponent, ThreeJSView } from "src/abstractions/threejsComponent";
import { ExtensionComponent } from "src/extensionComponent";

export const VIEW_TYPE_FBX = "extended-file-support-FBX";

export class FBXComponent extends ThreeJSComponent {
	protected readonly format = "fbx";
}

export class FBXView extends ThreeJSView<FBXComponent> {
	getComponent(): new (...args: ConstructorParameters<typeof ExtensionComponent>) => FBXComponent {
		return FBXComponent;
	}

	getViewType(): string {
		return VIEW_TYPE_FBX;
	}
}
