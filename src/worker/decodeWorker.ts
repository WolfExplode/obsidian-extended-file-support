import { loadImage, type DecodeFormat } from "src/decoding/decoders";
import { handleModelRequest } from "./modelWorker";
import type { ModelRequest } from "./modelMessages";

export interface DecodeRequest {
	id: number;
	format: DecodeFormat;
	url: string;
}

export type DecodeResponse = { id: number; bitmap: ImageBitmap } | { id: number; error: string };

// TS's "dom" lib types `self` as Window, not WorkerGlobalScope; this file only needs the
// small subset below, so we type it locally instead of pulling in the (conflicting) "webworker" lib.
declare const self: {
	onmessage: ((event: MessageEvent<DecodeRequest | ModelRequest>) => void) | null;
	postMessage: (message: DecodeResponse, transfer: Transferable[]) => void;
};

self.onmessage = async ({ data }) => {
	if ("model" in data) {
		handleModelRequest(data);
		return;
	}
	const { id, format, url } = data;
	try {
		const bitmap = await loadImage(format, url);
		self.postMessage({ id, bitmap }, [bitmap]);
	} catch (err) {
		self.postMessage({ id, error: err instanceof Error ? err.message : String(err) }, []);
	}
};
