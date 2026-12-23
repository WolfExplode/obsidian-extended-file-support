import createDecoder, { type JXLModule } from "@jsquash/jxl/codec/dec/jxl_dec.js";
import { DecodedImage } from "src/decoding/decodedImage";

let compiled: Promise<WebAssembly.Module> | undefined;

function getCompiled(): Promise<WebAssembly.Module> {
	return compiled ??= (async () => {
		// Imported here so that only opening a .jxl unpacks the decoder.
		// @ts-ignore
		const { default: binary } = await import("../../node_modules/@jsquash/jxl/codec/dec/jxl_dec.wasm");
		return WebAssembly.compile(binary);
	})();
}

/** Decodes to sRGB; an animation gives its first frame. */
export async function decodeJXL(buffer: ArrayBuffer): Promise<DecodedImage> {
	const module = await getCompiled();
	// A new instance per image: its memory grows to hundreds of megabytes for a
	// large one, and can only be freed by dropping the instance.
	const decoder = await new Promise<JXLModule>((resolve, reject) => {
		createDecoder({
			noInitialRun: true,
			locateFile: (path: string) => path,
			instantiateWasm: (imports: WebAssembly.Imports, done: (instance: WebAssembly.Instance) => void) => {
				WebAssembly.instantiate(module, imports).then(done).catch(reject);
				return {};
			},
		}).then(resolve, reject);
	});
	const image = decoder.decode(buffer);
	if (!image) throw new Error("This is not a complete JPEG XL image");
	return { width: image.width, height: image.height, rgba: image.data as Uint8ClampedArray<ArrayBuffer> };
}
