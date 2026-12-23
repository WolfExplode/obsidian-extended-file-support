import { TIFFLoader } from "three/examples/jsm/loaders/TIFFLoader.js";
import { asClamped, DecodedImage } from "src/decoding/decodedImage";

export function decodeTIFF(buffer: ArrayBuffer): DecodedImage {
	const { data, width, height } = new TIFFLoader().parse(new Uint8Array(buffer));
	return { width, height, rgba: asClamped(data) };
}
