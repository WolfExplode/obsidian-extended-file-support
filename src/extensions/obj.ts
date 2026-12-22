import { ThreeJSComponent, ThreeJSView } from "src/abstractions/threejsComponent";
import { ExtensionComponent } from "src/extensionComponent";

export const VIEW_TYPE_OBJ = "extended-file-support-obj";

export class OBJComponent extends ThreeJSComponent {
	protected readonly format = "obj";
}

export class OBJView extends ThreeJSView<OBJComponent> {
	getComponent(): new (...args: ConstructorParameters<typeof ExtensionComponent>) => OBJComponent {
		return OBJComponent;
	}

	getViewType(): string {
		return VIEW_TYPE_OBJ;
	}
} 
