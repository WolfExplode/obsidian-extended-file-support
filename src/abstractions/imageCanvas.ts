/** Draws a decoded image at the requested size, and frees it. */
export function renderBitmapToCanvas(bitmap: ImageBitmap, targetWidth?: number, targetHeight?: number): HTMLCanvasElement {
	const canvasEl = document.createElement("canvas");

	canvasEl.width = targetWidth ?? bitmap.width;
	canvasEl.height = targetHeight ?? (targetWidth ? (bitmap.height / bitmap.width * targetWidth) : bitmap.height);
	const context = canvasEl.getContext("2d");

	if (targetWidth) {
		// The browser scales a canvas more smoothly than a bitmap.
		const fullSize = renderBitmapToCanvas(bitmap);
		context?.drawImage(fullSize, 0, 0, canvasEl.width, canvasEl.height);
	} else {
		canvasEl.addClass("full-width");
		context?.drawImage(bitmap, 0, 0);
		bitmap.close();
	}

	return canvasEl;
}
