/** Schedule only useful model frames; frame ownership stays with the embed's window. */
export class ModelRenderScheduler {
	private frame: number | null = null;
	private visible = false;
	private dirty = true;
	private disposed = false;

	constructor(
		private request: (callback: () => void) => number,
		private cancel: (id: number) => void,
		private render: () => void,
		private animated: () => boolean,
	) {}

	setVisible(visible: boolean): void {
		if (this.disposed || this.visible === visible) return;
		this.visible = visible;
		if (!visible) {
			this.cancelFrame();
		} else {
			this.invalidate();
		}
	}

	invalidate(): void {
		if (this.disposed) return;
		this.dirty = true;
		this.schedule();
	}

	private schedule(): void {
		if (this.disposed || !this.visible || this.frame !== null || (!this.dirty && !this.animated())) return;
		this.frame = this.request(() => {
			this.frame = null;
			if (this.disposed || !this.visible) return;
			this.dirty = false;
			this.render();
			this.schedule();
		});
	}

	private cancelFrame(): void {
		if (this.frame !== null) this.cancel(this.frame);
		this.frame = null;
	}

	dispose(): void {
		this.disposed = true;
		this.cancelFrame();
	}
}
