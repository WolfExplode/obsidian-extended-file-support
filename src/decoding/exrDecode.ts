import { EXRLoader } from "three/examples/jsm/loaders/EXRLoader.js";
import { FloatType, HalfFloatType } from "three";
import { tonemapLinearFloatToRGBA, tonemapLinearHalfToRGBA } from "src/abstractions/hdrTonemap";
import { DecodedImage } from "src/decoding/decodedImage";

const HALF = 1;

/** Whether the pixels are stored as 16-bit floats, from the first channel in the header. */
function storesHalfFloats(buffer: ArrayBuffer): boolean {
	const bytes = new Uint8Array(buffer);
	const view = new DataView(buffer);
	let at = 8; // after the magic number and version
	const text = () => {
		let value = "";
		while (at < bytes.length && bytes[at] !== 0) value += String.fromCharCode(bytes[at++]);
		at++;
		return value;
	};
	while (at < bytes.length) {
		const name = text();
		if (!name) return false;
		text(); // attribute type
		const size = view.getUint32(at, true);
		at += 4;
		if (name === "channels") {
			text(); // channel name
			return view.getInt32(at, true) === HALF;
		}
		at += size;
	}
	return false;
}

export function decodeEXR(buffer: ArrayBuffer): DecodedImage {
	const half = storesHalfFloats(buffer);
	const loader = new EXRLoader();
	loader.setDataType(half ? HalfFloatType : FloatType);
	const { data, width, height } = loader.parse(buffer);

	// EXRLoader's parsed data is bottom-up (three sets texture.flipY = false, i.e.
	// GL-ready as-is), so it needs flipping to display top-down in a canvas.
	const rgba = half
		? tonemapLinearHalfToRGBA(data as Uint16Array, width, height, true)
		: tonemapLinearFloatToRGBA(data as Float32Array, width, height, true);

	return { width, height, rgba };
}
