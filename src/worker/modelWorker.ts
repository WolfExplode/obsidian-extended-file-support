import * as THREE from "three";
import { ModelScene, type FrameSource } from "src/abstractions/modelScene";
import type { ModelFailure, ModelRequest } from "./modelMessages";

declare const self: FrameSource & { postMessage(message: ModelFailure): void; window?: unknown };

const scenes = new Map<number, ModelScene>();
let prepared = false;

/** Workers have no <img>, which three's loaders use for textures. */
function prepareLoaders(): void {
	if (prepared) return;
	prepared = true;
	self.window ??= self; // FBXLoader makes object URLs through it
	THREE.ImageLoader.prototype.load = function (this: THREE.ImageLoader, url, onLoad, _onProgress, onError) {
		const resolved = this.manager.resolveURL((this.path ?? "") + url);
		this.manager.itemStart(resolved);
		(async () => {
			const response = await fetch(resolved);
			if (!response.ok) throw new Error(`Could not load ${resolved}`);
			// WebGL cannot flip or convert a bitmap on upload, as it does with an <img>.
			return createImageBitmap(await response.blob(), {
				imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none",
			});
		})().then(bitmap => {
			onLoad?.(bitmap as unknown as HTMLImageElement);
			this.manager.itemEnd(resolved);
		}, error => {
			onError?.(error);
			this.manager.itemError(resolved);
			this.manager.itemEnd(resolved);
		});
		return undefined as unknown as HTMLImageElement; // set once loaded, as before
	};
}

export function handleModelRequest(request: ModelRequest): void {
	switch (request.model) {
		case "create":
			prepareLoaders();
			try {
				scenes.set(request.id, new ModelScene(request.canvas, request.options, self));
			} catch (error) {
				self.postMessage({ id: request.id, error: String(error) });
			}
			break;
		case "visible": scenes.get(request.id)?.setVisible(request.visible); break;
		case "resize": scenes.get(request.id)?.resize(request.width, request.height); break;
		case "dispose":
			scenes.get(request.id)?.dispose();
			scenes.delete(request.id);
			break;
	}
}
