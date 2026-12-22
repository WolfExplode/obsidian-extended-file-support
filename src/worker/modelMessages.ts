import type { ModelOptions } from "src/abstractions/modelScene";

export type ModelRequest =
	| { model: "create"; id: number; canvas: OffscreenCanvas; options: ModelOptions }
	| { model: "visible"; id: number; visible: boolean }
	| { model: "resize"; id: number; width: number; height: number }
	| { model: "dispose"; id: number };

/** The model could not be drawn in the worker at all, so its canvas is of no use. */
export interface ModelFailure { id: number; error: string }
