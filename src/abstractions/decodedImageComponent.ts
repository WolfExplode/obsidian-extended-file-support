import { AltTextParsed, ExtensionComponent } from "src/extensionComponent";
import { renderBitmapToCanvas } from "./imageCanvas";
import type { DecodeFormat } from "src/decoding/decoders";

/** An image the browser cannot show by itself. */
export abstract class DecodedImageComponent extends ExtensionComponent {
	protected abstract readonly format: DecodeFormat;

	parseLinkText(_: AltTextParsed): void { }

	async loadFile(): Promise<void> {
		const resource = this.plugin.app.vault.getResourcePath(this.file);
		const bitmap = await this.plugin.imageDecode.decode(this.format, resource);
		this.show(renderBitmapToCanvas(bitmap, this.width, this.height));
	}

	protected show(canvasEl: HTMLCanvasElement): void {
		this.contentEl.empty();
		this.contentEl.removeClass("extended-file-loading");
		this.contentEl.addClasses(["media-embed", "image-embed"]);
		this.contentEl.append(canvasEl);
	}

	cleanup(): void { }
}
