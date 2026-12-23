/** Reads the bit fields of a JPEG XL codestream (ISO/IEC 18181-1), least significant bit first. */
class BitReader {
	private at = 0;

	constructor(private readonly bytes: Uint8Array) { }

	bits(count: number): number {
		let value = 0;
		for (let i = 0; i < count; i++, this.at++) {
			const byte = this.at >> 3;
			if (byte >= this.bytes.length) throw new Error("Unexpected end of the JPEG XL header");
			value += ((this.bytes[byte] >> (this.at & 7)) & 1) * 2 ** i;
		}
		return value;
	}

	bool(): boolean {
		return this.bits(1) === 1;
	}

	/** One of four ranges, each a number of bits to read and an offset to add. */
	u32(...ranges: [bits: number, offset: number][]): number {
		const [bits, offset] = ranges[this.bits(2)];
		return this.bits(bits) + offset;
	}

	enum(): number {
		return this.u32([0, 0], [0, 1], [4, 2], [6, 18]);
	}
}

const LARGEST_HEADER = 4096;

/** The start of the codestream, which may be wrapped in a container of boxes. */
function findCodestream(bytes: Uint8Array): Uint8Array | null {
	if (bytes[0] === 0xff && bytes[1] === 0x0a) return bytes.subarray(0, LARGEST_HEADER);
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	for (let at = 0; at + 16 <= bytes.length;) {
		let size = view.getUint32(at);
		const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
		let header = 8;
		if (size === 1) {
			size = view.getUint32(at + 8) * 2 ** 32 + view.getUint32(at + 12);
			header = 16;
		}
		// A partial codestream box starts with its index.
		if (type === "jxlc" || type === "jxlp") {
			const start = at + header + (type === "jxlp" ? 4 : 0);
			return bytes.subarray(start, start + LARGEST_HEADER);
		}
		if (size < header) return null;
		at += size;
	}
	return null;
}

function skipSize(header: BitReader): void {
	const small = header.bool();
	const length = () => small ? header.bits(5) : header.u32([9, 1], [13, 1], [18, 1], [30, 1]);
	length();
	if (header.bits(3) === 0) length(); // otherwise the width is a fixed ratio of the height
}

/** Whether the samples are whole numbers. */
function readBitDepth(header: BitReader): boolean {
	if (header.bool()) return false;
	header.u32([0, 8], [0, 10], [0, 12], [6, 1]);
	return true;
}

const ALPHA = 0, RGB = 0, GRAY = 1, D65 = 1, SRGB_PRIMARIES = 1, SRGB_TRANSFER = 13;

/**
 * Whether this is a still image in plain sRGB, so its pixels can be shown as they
 * are decoded. False when in doubt, for anything rarer.
 */
export function isPlainSRGB(file: Uint8Array): boolean {
	const codestream = findCodestream(file);
	if (!codestream || codestream[0] !== 0xff || codestream[1] !== 0x0a) return false;
	try {
		const header = new BitReader(codestream.subarray(2));
		skipSize(header);
		if (header.bool()) return true; // all defaults
		if (header.bool()) {
			header.bits(3); // orientation
			if (header.bool()) skipSize(header); // intrinsic size
			if (header.bool() || header.bool()) return false; // preview, animation
		}
		if (!readBitDepth(header)) return false;
		header.bool(); // 16-bit buffers suffice
		const extraChannels = header.u32([0, 0], [0, 1], [4, 2], [12, 1]);
		for (let i = 0; i < extraChannels; i++) {
			if (header.bool()) continue; // all defaults: 8-bit alpha
			if (header.enum() !== ALPHA || !readBitDepth(header)) return false;
			header.u32([0, 0], [0, 3], [0, 4], [3, 1]); // subsampling
			header.bits(8 * header.u32([0, 0], [4, 0], [5, 16], [10, 48])); // name
			if (header.bool()) return false; // premultiplied
		}
		header.bool(); // stored as XYB
		if (header.bool()) return true; // default color encoding
		if (header.bool()) return false; // ICC profile
		const space = header.enum();
		if (space !== RGB && space !== GRAY) return false;
		if (header.enum() !== D65) return false;
		if (space === RGB && header.enum() !== SRGB_PRIMARIES) return false;
		if (header.bool()) return false; // plain gamma
		return header.enum() === SRGB_TRANSFER;
	} catch {
		return false;
	}
}
