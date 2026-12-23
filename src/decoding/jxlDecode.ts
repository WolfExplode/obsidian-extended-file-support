import { asClamped, type DecodedImage } from "src/decoding/decodedImage";
import { isPlainSRGB } from "src/decoding/jxlHeader";

interface Pixels {
	width: number;
	height: number;
	data: Uint8ClampedArray;
	/** Bits per sample; above 8 each takes two bytes, up to 2 ** depth - 1. */
	depth?: number;
}

/** Both decoders are libjxl. Each returns something else when it fails. */
interface Decoder {
	decode(file: BufferSource): Pixels | string | null;
}

type DecoderFactory = (options: object) => Promise<Decoder>;

interface DecoderModule {
	create: DecoderFactory;
	wasm: WebAssembly.Module;
}

function once<T>(load: () => Promise<T>): () => Promise<T> {
	let result: Promise<T> | undefined;
	return () => result ??= load();
}

/** Uses SIMD instructions, which makes it about four times faster, but does not convert colors. */
const loadFast = once(async (): Promise<DecoderModule> => {
	// The decoder makes its result with this global.
	Object.assign(globalThis, {
		_icodec_ImageData: (data: Uint8ClampedArray, width: number, height: number, depth: number): Pixels => ({ data, width, height, depth }),
	});
	const [{ default: create }, { default: load }] = await Promise.all([
		// @ts-ignore
		import("../../node_modules/icodec/dist/jxl-dec.js"),
		// @ts-ignore
		import("../../node_modules/icodec/dist/jxl-dec.wasm"),
	]);
	return { create, wasm: await WebAssembly.compile(await load()) };
});

/** Converts any color space to sRGB, HDR included. */
const loadConverting = once(async (): Promise<DecoderModule> => {
	const [{ default: create }, { default: load }] = await Promise.all([
		// @ts-ignore
		import("../../node_modules/@jsquash/jxl/codec/dec/jxl_dec.js"),
		// @ts-ignore
		import("../../node_modules/@jsquash/jxl/codec/dec/jxl_dec.wasm"),
	]);
	return { create, wasm: await WebAssembly.compile(await load()) };
});

async function decodeWith({ create, wasm }: DecoderModule, buffer: ArrayBuffer): Promise<Pixels> {
	// A new instance per image: its memory grows to hundreds of megabytes for a
	// large one, and can only be freed by dropping the instance.
	const decoder = await new Promise<Decoder>((resolve, reject) => {
		create({
			noInitialRun: true,
			locateFile: (path: string) => path,
			instantiateWasm: (imports: WebAssembly.Imports, done: (instance: WebAssembly.Instance) => void) => {
				WebAssembly.instantiate(wasm, imports).then(done).catch(reject);
				return {};
			},
		}).then(resolve, reject);
	});
	const image = decoder.decode(buffer);
	if (!image || typeof image === "string") throw new Error("This is not a complete JPEG XL image");
	return image;
}

function toBytes({ data, depth = 8 }: Pixels): Uint8ClampedArray<ArrayBuffer> {
	if (depth <= 8) return asClamped(data);
	const samples = new Uint16Array(data.buffer, data.byteOffset, data.byteLength >> 1);
	const bytes = new Uint8ClampedArray(samples.length);
	const scale = 255 / (2 ** depth - 1);
	for (let i = 0; i < samples.length; i++) bytes[i] = samples[i] * scale;
	return bytes;
}

/** Decodes to sRGB; an animation gives its first frame. */
export async function decodeJXL(buffer: ArrayBuffer): Promise<DecodedImage> {
	const decoder = isPlainSRGB(new Uint8Array(buffer)) ? await loadFast() : await loadConverting();
	const image = await decodeWith(decoder, buffer);
	return { width: image.width, height: image.height, rgba: toBytes(image) };
}
