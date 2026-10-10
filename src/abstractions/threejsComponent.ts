import { AltTextParsed, ExtensionComponent } from "src/extensionComponent";
import { ExtensionView } from "src/extensionView";
import * as THREE from 'three';
import { ModelRenderScheduler } from './modelRenderScheduler';

export const VIEW_TYPE_OBJ = "extended-file-support-obj";

export abstract class ThreeJSComponent extends ExtensionComponent {
	renderer?: THREE.WebGLRenderer;
	scene?: THREE.Scene;
	resizeObserver?: ResizeObserver;
	spin: boolean;
	camLookAt: THREE.Vector3;
	camPos: THREE.Vector3;
	private renderScheduler?: ModelRenderScheduler;
	private intersectionObserver?: IntersectionObserver;
	private removeVisibilityListener?: () => void;

	abstract loadModel(resource: string, scene: THREE.Scene): void;

	protected createModelLoadingManager(scene: THREE.Scene): THREE.LoadingManager {
		return new THREE.LoadingManager(() => {
			// Texture loading can finish after the model callback, including with spin=false.
			if (this.scene === scene) this.renderScheduler?.invalidate();
		});
	}

	/** Ignore a loader completing for a closed view or an older file revision. */
	protected addLoadedModel(scene: THREE.Scene, model: THREE.Object3D): void {
		if (this.scene !== scene) {
			this.disposeModel(model);
			return;
		}
		scene.add(model);
		this.renderScheduler?.invalidate();
	}

	private disposeModel(model: THREE.Object3D): void {
		const geometries = new Set<THREE.BufferGeometry>();
		const materials = new Set<THREE.Material>();
		const textures = new Set<THREE.Texture>();
		model.traverse(object => {
			if (!(object instanceof THREE.Mesh)) return;
			geometries.add(object.geometry);
			for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
				materials.add(material);
				for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
			}
		});
		textures.forEach(texture => texture.dispose());
		materials.forEach(material => material.dispose());
		geometries.forEach(geometry => geometry.dispose());
	}

	parseLinkText(settings: AltTextParsed): void {
		//#region spin
		if (settings["spin"] && settings["spin"].toLowerCase() == "true") {
			this.spin = true;
		} else if (settings["spin"] && settings["spin"].toLowerCase() == "false") {
			this.spin = false
		} else {
			this.spin = this.plugin.settings.animate_3d_objects;
		}
		//#endregion spin

		//#region camLookAt
		let camLookAtValid = false;
		if (settings["camLookAt"]) {
			const [x, y, z] = settings["camLookAt"].split(',');
			if (Number(x) && Number(y) && Number(z)) {
				this.camLookAt = new THREE.Vector3(Number(x), Number(y), Number(z));
				camLookAtValid = true;
			}
		}

		if (!camLookAtValid) {
			this.camLookAt = new THREE.Vector3(0, 0, 0);
		}
		//#endregion camLookAt

		//#region camPos
		let camPosValid = false;
		if (settings["camPos"]) {
			const [x, y, z] = settings["camPos"].split(',');
			if (Number(x) && Number(y) && Number(z)) {
				this.camPos = new THREE.Vector3(Number(x), Number(y), Number(z));
				camPosValid = true;
			}
		}
		
		if (!camPosValid) {
			this.camPos = new THREE.Vector3(1, 0.5, 1);
		}
		//#endregion camPos
	}

	async loadFile(): Promise<void> {
		this.cleanup();
		this.scene = new THREE.Scene();
		const scene = this.scene;
		const doc = this.contentEl.ownerDocument;
		const win = doc.defaultView as Window & typeof globalThis;

		// Subtract 1 to remove the scrollbar...
		let width = this.width ?? this.contentEl.innerWidth - 1;
		width = width > 0 ? width : 1;
		const height = Math.max(1, this.height ?? width);

		this.renderer = new THREE.WebGLRenderer({ canvas: doc.createElement('canvas') });
		this.renderer.setSize(width, height);
		this.renderer.setClearColor(0x000000, 0); 

		const camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 1000 );
		camera.position.set(this.camPos.x, this.camPos.y, this.camPos.z);
		camera.lookAt(this.camLookAt);

		const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
		this.scene.add(ambientLight);

		const directionalLight = new THREE.DirectionalLight(0xffffff, 0.7);
        directionalLight.position.set(0, 5, 0); // Above the object
        directionalLight.castShadow = true;
        this.scene.add(directionalLight);

		const resource = this.plugin.app.vault.getResourcePath(this.file);

		this.contentEl.empty();
		this.contentEl.removeClass("extended-file-loading");
		this.contentEl.append(this.renderer.domElement);

		let angle = 0;
		const radius = 1;

		this.renderScheduler = new ModelRenderScheduler(
			callback => win.requestAnimationFrame(callback),
			id => win.cancelAnimationFrame(id),
			() => {
				if (this.scene && this.renderer) {
					if (this.spin) {
						angle += 0.01;
						camera.position.x = radius * Math.cos(angle);
						camera.position.z = radius * Math.sin(angle);
						camera.lookAt(this.camLookAt);
					}
					this.renderer.render(this.scene, camera);
				}
			},
			() => this.spin,
		);

		let intersecting = false;
		const updateVisibility = () => this.renderScheduler?.setVisible(
			intersecting && doc.visibilityState === 'visible',
		);
		this.intersectionObserver = new win.IntersectionObserver(entries => {
			intersecting = entries.some(entry => entry.isIntersecting && entry.intersectionRect.width > 0 && entry.intersectionRect.height > 0);
			updateVisibility();
		});
		this.intersectionObserver.observe(this.renderer.domElement);
		doc.addEventListener('visibilitychange', updateVisibility);
		this.removeVisibilityListener = () => doc.removeEventListener('visibilitychange', updateVisibility);

		this.resizeObserver = new win.ResizeObserver(() => {
			if (!this.width) {
				const width = Math.max(1, this.contentEl.innerWidth - 1);
				const height = Math.max(1, this.height ?? width);
				this.renderer?.setSize(width, height);
				camera.aspect = width / height;
			}
			camera.updateProjectionMatrix();
			this.renderScheduler?.invalidate();
		});

		this.resizeObserver.observe(this.contentEl);
		this.loadModel(resource, scene);
	}

	cleanup(): void {
		this.renderScheduler?.dispose();
		this.renderScheduler = undefined;
		this.intersectionObserver?.disconnect();
		this.intersectionObserver = undefined;
		this.removeVisibilityListener?.();
		this.removeVisibilityListener = undefined;
		this.renderer?.dispose();
		this.renderer = undefined;

		if (this.scene) this.disposeModel(this.scene);
		this.scene = undefined;

		if (this.resizeObserver) {
			this.resizeObserver.disconnect();
			this.resizeObserver = undefined;
		}
	}

	protected scaleGroup(group: THREE.Group) {
		const size_box = new THREE.Box3().setFromObject(group);
		const size = size_box.getSize(new THREE.Vector3());
		
		const scale_ratio = 1 / Math.max(size.x, size.y, size.z);
		group.scale.set(scale_ratio, scale_ratio, scale_ratio);
	}

	protected centerGroup(group: THREE.Group) {
		const center_box = new THREE.Box3().setFromObject(group);
		const center = center_box.getCenter(new THREE.Vector3());

		group.position.sub(center);
	}
}

export abstract class ThreeJSView<T extends ThreeJSComponent> extends ExtensionView<T> {
	getIcon(): string {
		return "box";
	}
} 
