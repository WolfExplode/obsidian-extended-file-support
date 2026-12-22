import { ThreeJSComponent, ThreeJSView } from "src/abstractions/threejsComponent";
import { ExtensionComponent } from "src/extensionComponent";

export const VIEW_TYPE_STL = "extended-file-support-STL";

export class STLComponent extends ThreeJSComponent {
	protected readonly format = "stl";
}

export class STLView extends ThreeJSView<STLComponent> {
	getComponent(): new (...args: ConstructorParameters<typeof ExtensionComponent>) => STLComponent {
		return STLComponent;
	}

	getViewType(): string {
		return VIEW_TYPE_STL;
	}
} 
