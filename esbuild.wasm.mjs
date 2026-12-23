import { readFileSync } from "fs";
import { join } from "path";
import { gzipSync } from "zlib";

/** Imports a .wasm file as a function that unpacks it. It is stored compressed, and costs nothing until then. */
export const wasmPlugin = {
	name: "wasm",
	setup(build) {
		build.onResolve({ filter: /\.wasm$/ }, args => {
			if (args.resolveDir === "") return;
			return { path: join(args.resolveDir, args.path), namespace: "wasm-binary" };
		});

		build.onLoad({ filter: /\.wasm$/, namespace: "wasm-binary" }, args => ({
			contents: `
				export default async function load() {
					const packed = Uint8Array.from(atob("${gzipSync(readFileSync(args.path), { level: 9 }).toString("base64")}"), c => c.charCodeAt(0));
					const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream("gzip"));
					return new Uint8Array(await new Response(stream).arrayBuffer());
				}
			`,
			loader: "js",
		}));
	},
};
