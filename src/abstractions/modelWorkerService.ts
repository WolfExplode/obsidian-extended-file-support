import type { ModelFailure, ModelRequest } from "src/worker/modelMessages";
import type { ModelOptions } from "./modelScene";

export interface ModelHandle {
	setVisible(visible: boolean): void;
	resize(width: number, height: number): void;
	dispose(): void;
}

/** Draws models in one worker, so that loading and spinning them never holds up the app. */
export class ModelWorkerService {
	private worker?: Promise<Worker>;
	private nextId = 0;
	private readonly failures = new Map<number, () => void>();

	constructor(private readonly getWorkerUrl: () => Promise<string>) { }

	/** Rejects if there is no worker; calls `onFailure` if it turns out to have no WebGL. */
	async create(canvas: HTMLCanvasElement, options: ModelOptions, onFailure: () => void): Promise<ModelHandle> {
		const worker = await this.getWorker();
		const offscreen = canvas.transferControlToOffscreen();
		const id = this.nextId++;
		this.failures.set(id, onFailure);

		const send = (request: ModelRequest, transfer: Transferable[] = []) => worker.postMessage(request, transfer);
		send({ model: "create", id, canvas: offscreen, options }, [offscreen]);
		return {
			setVisible: visible => send({ model: "visible", id, visible }),
			resize: (width, height) => send({ model: "resize", id, width, height }),
			dispose: () => {
				this.failures.delete(id);
				send({ model: "dispose", id });
			},
		};
	}

	private getWorker(): Promise<Worker> {
		return this.worker ??= this.getWorkerUrl().then(url => {
			const worker = new Worker(url);
			worker.onmessage = (event: MessageEvent<ModelFailure>) => {
				console.warn("Extended File Support: drawing 3D models on the main thread instead.", event.data.error);
				this.fail([event.data.id]);
			};
			worker.onerror = event => {
				console.warn("Extended File Support: 3D worker failed.", event.message);
				this.fail([...this.failures.keys()]);
			};
			return worker;
		});
	}

	private fail(ids: number[]): void {
		for (const id of ids) {
			const onFailure = this.failures.get(id);
			this.failures.delete(id);
			onFailure?.();
		}
	}

	destroy(): void {
		this.failures.clear();
		this.worker?.then(worker => worker.terminate(), () => { });
		this.worker = undefined;
	}
}
