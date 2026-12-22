import { Plugin } from "obsidian";
import { loadImage, type DecodeFormat } from "src/decoding/decoders";
import type { DecodeRequest, DecodeResponse } from "src/worker/decodeWorker";

// Thrown when the worker infrastructure itself (reading worker.js, constructing a Worker) fails,
// as opposed to a legitimate decode error for a specific file. Only then is it worth decoding
// on the main thread instead.
class WorkerInfraError extends Error { }

interface PendingRequest {
	resolve: (result: ImageBitmap) => void;
	reject: (error: Error) => void;
}

// Caps the pool size so we don't spin up a worker per core on huge machines for what's
// still a fairly bursty, embed-driven workload.
const MAX_POOL_SIZE = 4;

interface PoolWorker {
	worker: Worker;
	inFlight: number;
}

export class ImageDecodeService {
	private pool: PoolWorker[] = [];
	private workerUrl?: Promise<string>;
	private nextId = 0;
	private readonly pending = new Map<number, PendingRequest>();
	private initPromise?: Promise<PoolWorker[]>;

	constructor(private readonly plugin: Plugin) { }

	async decode(format: DecodeFormat, url: string): Promise<ImageBitmap> {
		try {
			return await this.decodeInWorker(format, url);
		} catch (err) {
			if (!(err instanceof WorkerInfraError)) throw err;
			console.warn(`Extended File Support: worker unavailable, decoding ${format} on main thread instead.`, err);
			return loadImage(format, url);
		}
	}

	private async decodeInWorker(format: DecodeFormat, url: string): Promise<ImageBitmap> {
		const pool = await this.getPool();
		const poolWorker = pool.reduce((least, current) => current.inFlight < least.inFlight ? current : least);
		const id = this.nextId++;

		poolWorker.inFlight++;

		return new Promise<ImageBitmap>((resolve, reject) => {
			this.pending.set(id, {
				resolve: (result) => { poolWorker.inFlight--; resolve(result); },
				reject: (err) => { poolWorker.inFlight--; reject(err); },
			});

			const request: DecodeRequest = { id, format, url };
			poolWorker.worker.postMessage(request);
		});
	}

	private async getPool(): Promise<PoolWorker[]> {
		if (this.pool.length > 0) return this.pool;

		if (!this.initPromise) {
			this.initPromise = this.createPool().catch((err) => {
				this.initPromise = undefined;
				throw new WorkerInfraError(err instanceof Error ? err.message : String(err));
			});
		}

		return this.initPromise;
	}

	/** The script shared by all of the plugin's workers. */
	getWorkerUrl(): Promise<string> {
		return this.workerUrl ??= (async () => {
			const dir = this.plugin.manifest.dir;
			if (!dir) throw new Error("Plugin directory unavailable");

			const source = await this.plugin.app.vault.adapter.read(`${dir}/worker.js`);
			return URL.createObjectURL(new Blob([source], { type: "application/javascript" }));
		})();
	}

	private async createPool(): Promise<PoolWorker[]> {
		const url = await this.getWorkerUrl();
		const size = Math.max(1, Math.min(MAX_POOL_SIZE, navigator.hardwareConcurrency || 1));
		this.pool = Array.from({ length: size }, () => this.createWorker(url));
		return this.pool;
	}

	private createWorker(url: string): PoolWorker {
		const worker = new Worker(url);
		const poolWorker: PoolWorker = { worker, inFlight: 0 };

		worker.onmessage = (event: MessageEvent<DecodeResponse>) => {
			const response = event.data;
			const pending = this.pending.get(response.id);
			if (!pending) return;
			this.pending.delete(response.id);

			if ("error" in response) {
				pending.reject(new Error(response.error));
			} else {
				pending.resolve(response.bitmap);
			}
		};

		worker.onerror = (event: ErrorEvent) => {
			for (const request of this.pending.values()) {
				request.reject(new WorkerInfraError(event.message));
			}
			this.pending.clear();
		};

		return poolWorker;
	}

	destroy(): void {
		for (const poolWorker of this.pool) {
			poolWorker.worker.terminate();
		}
		this.pool = [];
		this.initPromise = undefined;

		if (this.workerUrl) {
			this.workerUrl.then(url => URL.revokeObjectURL(url), () => { });
			this.workerUrl = undefined;
		}

		for (const request of this.pending.values()) {
			request.reject(new Error("Image decode service destroyed"));
		}
		this.pending.clear();
	}
}
