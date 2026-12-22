import { TIFFLoader } from "three/examples/jsm/Addons.js";
import { DecodedImage } from "src/decoding/decodedImage";

export function decodeTIFF(buffer: ArrayBuffer): DecodedImage {
	const { data, width, height } = new TIFFLoader().parse(new Uint8Array(buffer));
	return { width, height, rgba: new Uint8ClampedArray(data) };
}
