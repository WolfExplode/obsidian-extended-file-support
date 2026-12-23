import { TGALoader } from "three/examples/jsm/loaders/TGALoader.js";
import { asClamped, DecodedImage } from "src/decoding/decodedImage";

// @types/three incorrectly types TGALoader.parse() as returning a DataTexture;
// at runtime it returns this plain data object (see three's TGALoader.js source).
interface TGAParseResult {
	data: Uint8Array;
	width: number;
	height: number;
}

export function decodeTGA(buffer: ArrayBuffer): DecodedImage {
	const { data, width, height } = new TGALoader().parse(buffer) as unknown as TGAParseResult;
	return { width, height, rgba: asClamped(data) };
}
