import { ThreeJSComponent, ThreeJSView } from "src/abstractions/threejsComponent";
import { ExtensionComponent } from "src/extensionComponent";

export const VIEW_TYPE_GLB = "extended-file-support-GLB";

export class GLBComponent extends ThreeJSComponent {
	protected readonly format = "glb";
}

export class GLBView extends ThreeJSView<GLBComponent> {
	getComponent(): new (...args: ConstructorParameters<typeof ExtensionComponent>) => GLBComponent {
		return GLBComponent;
	}

	getViewType(): string {
		return VIEW_TYPE_GLB;
	}
} 
