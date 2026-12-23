import { DecodedImage } from "./decodedImage";
import { decodeDDS } from "./ddsDecode";
import { decodeEXR } from "./exrDecode";
import { decodeHDR } from "./hdrDecode";
import { decodeJXL } from "./jxlDecode";
import { decodeTGA } from "./tgaDecode";
import { decodeTIFF } from "./tiffDecode";

const DECODERS = { dds: decodeDDS, exr: decodeEXR, hdr: decodeHDR, jxl: decodeJXL, tga: decodeTGA, tiff: decodeTIFF };

export type DecodeFormat = keyof typeof DECODERS;

/** Loads an image file and decodes it. Runs in the decode worker, or without one. */
export async function loadImage(format: DecodeFormat, url: string): Promise<ImageBitmap> {
	const response = await fetch(url);
	const { width, height, rgba }: DecodedImage = await DECODERS[format](await response.arrayBuffer());
	return createImageBitmap(new ImageData(rgba, width, height));
}
