import { DDSLoader } from "three/examples/jsm/loaders/DDSLoader.js";
import { RGBAFormat, RGBA_S3TC_DXT3_Format, RGBA_S3TC_DXT5_Format, RGB_S3TC_DXT1_Format } from "three";
import { DecodedImage } from "src/decoding/decodedImage";

/** Decodes a DXT image a block of 4x4 pixels at a time. */
function decodeDXTMip(data: Uint8Array, width: number, height: number, format: number): Uint8ClampedArray<ArrayBuffer> {
	const out = new Uint8ClampedArray(width * height * 4);

	const isDXT1 = format === RGB_S3TC_DXT1_Format;
	const isDXT3 = format === RGBA_S3TC_DXT3_Format;

	const blockCountX = Math.ceil(width / 4);
	const blockCountY = Math.ceil(height / 4);

	// Reused for every block. Clamped, so that they round the way `out` does.
	const colors = new Uint8ClampedArray(16);
	const alphaValues = new Uint8Array(8);
	const alpha = new Uint8Array(16).fill(255);

	let offset = 0;

	for (let by = 0; by < blockCountY; by++) {
		for (let bx = 0; bx < blockCountX; bx++) {
			if (isDXT3) {
				for (let i = 0; i < 16; i++) {
					const byte = data[offset + (i >> 1)];
					alpha[i] = ((i & 1) ? (byte >> 4) : (byte & 0xf)) * 17;
				}
				offset += 8;
			} else if (!isDXT1) {
				// DXT5
				const a0 = data[offset];
				const a1 = data[offset + 1];
				alphaValues[0] = a0;
				alphaValues[1] = a1;

				if (a0 > a1) {
					for (let i = 1; i <= 6; i++) alphaValues[i + 1] = Math.round(((7 - i) * a0 + i * a1) / 7);
				} else {
					for (let i = 1; i <= 4; i++) alphaValues[i + 1] = Math.round(((5 - i) * a0 + i * a1) / 5);
					alphaValues[6] = 0;
					alphaValues[7] = 255;
				}

				for (let half = 0; half < 2; half++) {
					const at = offset + 2 + half * 3;
					const bits = data[at] | (data[at + 1] << 8) | (data[at + 2] << 16);
					for (let i = 0; i < 8; i++) alpha[half * 8 + i] = alphaValues[(bits >> (i * 3)) & 0x7];
				}
				offset += 8;
			}

			const c0 = data[offset] | (data[offset + 1] << 8);
			const c1 = data[offset + 2] | (data[offset + 3] << 8);
			const r0 = (c0 >> 11) * 255 / 31, g0 = ((c0 >> 5) & 0x3f) * 255 / 63, b0 = (c0 & 0x1f) * 255 / 31;
			const r1 = (c1 >> 11) * 255 / 31, g1 = ((c1 >> 5) & 0x3f) * 255 / 63, b1 = (c1 & 0x1f) * 255 / 31;
			colors[0] = r0; colors[1] = g0; colors[2] = b0; colors[3] = 255;
			colors[4] = r1; colors[5] = g1; colors[6] = b1; colors[7] = 255;

			// BC2/BC3 (DXT3/DXT5) always use the 4-color interpolation, since alpha is stored separately.
			// BC1 (DXT1) switches to punch-through transparency when c0 <= c1.
			if (!isDXT1 || c0 > c1) {
				colors[8] = (2 * r0 + r1) / 3; colors[9] = (2 * g0 + g1) / 3; colors[10] = (2 * b0 + b1) / 3; colors[11] = 255;
				colors[12] = (r0 + 2 * r1) / 3; colors[13] = (g0 + 2 * g1) / 3; colors[14] = (b0 + 2 * b1) / 3; colors[15] = 255;
			} else {
				colors[8] = (r0 + r1) / 2; colors[9] = (g0 + g1) / 2; colors[10] = (b0 + b1) / 2; colors[11] = 255;
				colors[12] = colors[13] = colors[14] = colors[15] = 0;
			}

			const rows = Math.min(4, height - by * 4);
			const columns = Math.min(4, width - bx * 4);
			for (let py = 0; py < rows; py++) {
				const indexBits = data[offset + 4 + py];
				let outOffset = ((by * 4 + py) * width + bx * 4) * 4;
				for (let px = 0; px < columns; px++, outOffset += 4) {
					const color = ((indexBits >> (px * 2)) & 0x3) * 4;
					out[outOffset] = colors[color];
					out[outOffset + 1] = colors[color + 1];
					out[outOffset + 2] = colors[color + 2];
					out[outOffset + 3] = isDXT1 ? colors[color + 3] : alpha[py * 4 + px];
				}
			}

			offset += 8;
		}
	}

	return out;
}

export const UNSUPPORTED_DDS = "This DDS compression format is not supported";

export function decodeDDS(buffer: ArrayBuffer): DecodedImage {
	const parsed = new DDSLoader().parse(buffer, false);
	const mip = parsed.mipmaps[0];
	if (!mip || parsed.isCubemap) throw new Error(UNSUPPORTED_DDS);
	const { width, height } = mip;

	if (parsed.format === RGBAFormat) {
		// Uncompressed DDS: data is already decoded RGBA bytes.
		// Three.js's uncompressed-RGB path (no source alpha channel) currently writes 1 instead of 255
		// for alpha; treat a fully-degenerate alpha channel as opaque rather than showing a blank image.
		const rgba = new Uint8ClampedArray(mip.data as Uint8Array);
		let hasVisibleAlpha = false;
		for (let i = 3; i < rgba.length; i += 4) {
			if (rgba[i] > 1) {
				hasVisibleAlpha = true;
				break;
			}
		}
		if (!hasVisibleAlpha) {
			for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255;
		}
		return { width, height, rgba };
	}
	if (parsed.format === RGB_S3TC_DXT1_Format || parsed.format === RGBA_S3TC_DXT3_Format || parsed.format === RGBA_S3TC_DXT5_Format) {
		return { width, height, rgba: decodeDXTMip(mip.data as Uint8Array, width, height, parsed.format) };
	}
	throw new Error(UNSUPPORTED_DDS);
}
