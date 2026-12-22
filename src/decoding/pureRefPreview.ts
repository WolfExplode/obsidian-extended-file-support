// PureRef files (reverse engineered, see https://github.com/FyorDev/PureRef-format) start with
// a small metadata header (signature, version, build hash) followed by the embedded images.
// The first embedded image is the composite preview (used by the OS for thumbnails). Its length
// and the exact header layout differ across PureRef versions, and PureRef's "Image compression"
// preference means the preview can be stored as either PNG or JPEG, so both are searched for.
const IMAGE_FORMATS = [
	{
		mimeType: "image/png",
		header: [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A],
		end: [0x49, 0x45, 0x4E, 0x44, 0xAE, 0x42, 0x60, 0x82],
	},
	{
		mimeType: "image/jpeg",
		header: [0xFF, 0xD8, 0xFF],
		end: [0xFF, 0xD9],
	},
];
const IMAGE_MAX_FALLBACK_SIZE = 50 * 1024 * 1024;
const FIRST_LOOK = 1024 * 1024;

export type ExtractedImage = {
	data: Uint8Array<ArrayBuffer>,
	mimeType: string,
}

function findSequence(bytes: Uint8Array, sequence: number[], from: number): number {
	const last = bytes.length - sequence.length;
	for (let i = bytes.indexOf(sequence[0], from); i !== -1 && i <= last; i = bytes.indexOf(sequence[0], i + 1)) {
		if (sequence.every((byte, j) => bytes[i + j] === byte)) return i;
	}
	return -1;
}

/**
 * Finds the first image in the start of a .pur file. Null when it is not all there yet;
 * with `complete`, `bytes` is the whole file and an image without an end marker counts too.
 */
export function extractPureRefPreview(bytes: Uint8Array<ArrayBuffer>, complete: boolean): ExtractedImage | null {
	// Whichever supported image format's header occurs earliest in the file.
	const [first] = IMAGE_FORMATS
		.map(format => ({ format, start: findSequence(bytes, format.header, 0) }))
		.filter(({ start }) => start !== -1)
		.sort((a, b) => a.start - b.start);
	if (!first) return null;

	const { format, start } = first;
	const bodyStart = start + format.header.length;
	const marker = findSequence(bytes, format.end, bodyStart);
	let end = marker + format.end.length;
	if (marker === -1) {
		if (!complete) return null;
		// No end marker found, fall back to the start of the next image header (if any) as the boundary
		const next = findSequence(bytes, format.header, bodyStart);
		end = next !== -1 ? next : Math.min(start + IMAGE_MAX_FALLBACK_SIZE, bytes.length);
	}
	return { data: bytes.slice(start, end), mimeType: format.mimeType };
}

/** Reads a .pur file only as far as its preview; the rest can be hundreds of megabytes. */
export async function readPureRefPreview(file: ReadableStream<Uint8Array>): Promise<ExtractedImage | null> {
	const reader = file.getReader();
	let bytes = new Uint8Array(FIRST_LOOK);
	let length = 0;
	let nextLook = FIRST_LOOK;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) return extractPureRefPreview(bytes.subarray(0, length), true);
		if (length + value.length > bytes.length) {
			const larger = new Uint8Array(Math.max(bytes.length * 2, length + value.length));
			larger.set(bytes.subarray(0, length));
			bytes = larger;
		}
		bytes.set(value, length);
		length += value.length;
		if (length < nextLook) continue;
		const preview = extractPureRefPreview(bytes.subarray(0, length), false);
		if (preview) {
			void reader.cancel();
			return preview;
		}
		// Each look starts over, so look again only when there is twice as much.
		nextLook = length * 2;
	}
}
