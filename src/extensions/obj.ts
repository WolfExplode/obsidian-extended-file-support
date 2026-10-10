import { ThreeJSComponent, ThreeJSView } from "src/abstractions/threejsComponent";
import { ExtensionComponent } from "src/extensionComponent";
import { OBJLoader } from 'three/examples/jsm/Addons.js';
import type { Scene } from 'three';

export const VIEW_TYPE_OBJ = "extended-file-support-obj";

export class OBJComponent extends ThreeJSComponent {
	loadModel(resource: string, scene: Scene): void {
		const loader = new OBJLoader(this.createModelLoadingManager(scene));

		loader.load(resource, obj => {
			this.scaleGroup(obj);
			this.centerGroup(obj);

			this.addLoadedModel(scene, obj);
		}, undefined, e => {
			console.log("Error while loading", e);
		});
	}
}

export class OBJView extends ThreeJSView<OBJComponent> {
	getComponent(): new (...args: ConstructorParameters<typeof ExtensionComponent>) => OBJComponent {
		return OBJComponent;
	}

	getViewType(): string {
		return VIEW_TYPE_OBJ;
	}
} 
