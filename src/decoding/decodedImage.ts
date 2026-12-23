export interface DecodedImage {
	width: number;
	height: number;
	rgba: Uint8ClampedArray<ArrayBuffer>;
}

/** The same bytes, without copying them. */
export function asClamped(bytes: Uint8Array | Uint8ClampedArray): Uint8ClampedArray<ArrayBuffer> {
	return new Uint8ClampedArray(bytes.buffer as ArrayBuffer, bytes.byteOffset, bytes.byteLength);
}
