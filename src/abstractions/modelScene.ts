import * as THREE from 'three';
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { ModelRenderScheduler } from "./modelRenderScheduler";

export type ModelFormat = "fbx" | "glb" | "obj" | "stl";

export interface ModelOptions {
	url: string;
	format: ModelFormat;
	width: number;
	height: number;
	spin: boolean;
	camPos: [number, number, number];
	camLookAt: [number, number, number];
}

/** What a model needs from the window or worker that draws it. */
export interface FrameSource {
	requestAnimationFrame(callback: () => void): number;
	cancelAnimationFrame(id: number): void;
}

function scaleGroup(group: THREE.Object3D): void {
	const size = new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3());
	group.scale.setScalar(1 / Math.max(size.x, size.y, size.z));
}

function centerGroup(group: THREE.Object3D): void {
	group.position.sub(new THREE.Box3().setFromObject(group).getCenter(new THREE.Vector3()));
}

async function loadModel(format: ModelFormat, url: string, manager: THREE.LoadingManager): Promise<THREE.Object3D> {
	switch (format) {
		case "fbx": return new FBXLoader(manager).loadAsync(url);
		case "obj": return new OBJLoader(manager).loadAsync(url);
		case "glb": return (await new GLTFLoader(manager).loadAsync(url)).scene;
		case "stl": {
			const material = new THREE.MeshPhongMaterial({ color: 0x808080, specular: 0x111111, shininess: 100 });
			const model = new THREE.Mesh(await new STLLoader(manager).loadAsync(url), material);
			model.receiveShadow = true;
			model.castShadow = true;

			const group = new THREE.Group();
			group.add(model);
			group.rotateOnAxis(new THREE.Vector3(-1, 0, 0), Math.PI / 2);
			return group;
		}
	}
}

function disposeModel(model: THREE.Object3D): void {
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

/** One model on one canvas. Uses nothing of the DOM, so it also runs in a worker. */
export class ModelScene {
	private readonly renderer: THREE.WebGLRenderer;
	private readonly scene = new THREE.Scene();
	private readonly camera: THREE.PerspectiveCamera;
	private readonly scheduler: ModelRenderScheduler;
	private disposed = false;

	/** Throws if there is no WebGL here. */
	constructor(canvas: HTMLCanvasElement | OffscreenCanvas, options: ModelOptions, frames: FrameSource) {
		this.renderer = new THREE.WebGLRenderer({ canvas });
		this.renderer.setSize(options.width, options.height, false);
		this.renderer.setClearColor(0x000000, 0);

		const lookAt = new THREE.Vector3(...options.camLookAt);
		this.camera = new THREE.PerspectiveCamera(75, options.width / options.height, 0.1, 1000);
		this.camera.position.set(...options.camPos);
		this.camera.lookAt(lookAt);

		this.scene.add(new THREE.AmbientLight(0xffffff, 0.5));
		const directionalLight = new THREE.DirectionalLight(0xffffff, 0.7);
		directionalLight.position.set(0, 5, 0); // Above the object
		directionalLight.castShadow = true;
		this.scene.add(directionalLight);

		let angle = 0;
		const radius = 1;
		this.scheduler = new ModelRenderScheduler(
			callback => frames.requestAnimationFrame(callback),
			id => frames.cancelAnimationFrame(id),
			() => {
				if (options.spin) {
					angle += 0.01;
					this.camera.position.x = radius * Math.cos(angle);
					this.camera.position.z = radius * Math.sin(angle);
					this.camera.lookAt(lookAt);
				}
				this.renderer.render(this.scene, this.camera);
			},
			() => options.spin,
		);

		// Textures can finish after the model itself.
		const manager = new THREE.LoadingManager(() => this.scheduler.invalidate());
		loadModel(options.format, options.url, manager).then(model => {
			if (this.disposed) {
				disposeModel(model);
				return;
			}
			scaleGroup(model);
			centerGroup(model);
			this.scene.add(model);
			this.scheduler.invalidate();
		}).catch(error => console.error("Extended File Support: could not load 3D model.", error));
	}

	setVisible(visible: boolean): void {
		this.scheduler.setVisible(visible);
	}

	resize(width: number, height: number): void {
		this.renderer.setSize(width, height, false);
		this.camera.aspect = width / height;
		this.camera.updateProjectionMatrix();
		this.scheduler.invalidate();
	}

	dispose(): void {
		this.disposed = true;
		this.scheduler.dispose();
		this.renderer.dispose();
		disposeModel(this.scene);
	}
}
