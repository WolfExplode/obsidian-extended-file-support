import type { DecodedImage } from "./decodedImage";

type Decoder = (buffer: ArrayBuffer) => DecodedImage | Promise<DecodedImage>;

// Imported when first used: starting the plugin or a worker then runs none of them.
const DECODERS = {
	dds: async (): Promise<Decoder> => (await import("./ddsDecode")).decodeDDS,
	exr: async (): Promise<Decoder> => (await import("./exrDecode")).decodeEXR,
	hdr: async (): Promise<Decoder> => (await import("./hdrDecode")).decodeHDR,
	jxl: async (): Promise<Decoder> => (await import("./jxlDecode")).decodeJXL,
	tga: async (): Promise<Decoder> => (await import("./tgaDecode")).decodeTGA,
	tiff: async (): Promise<Decoder> => (await import("./tiffDecode")).decodeTIFF,
};

export type DecodeFormat = keyof typeof DECODERS;

/** Loads an image file and decodes it. Runs in the decode worker, or without one. */
export async function loadImage(format: DecodeFormat, url: string): Promise<ImageBitmap> {
	const file = fetch(url).then(response => response.arrayBuffer());
	const [decode, buffer] = await Promise.all([DECODERS[format](), file]);
	const { width, height, rgba } = await decode(buffer);
	return createImageBitmap(new ImageData(rgba, width, height));
}
