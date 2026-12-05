// Copies the ONNX Runtime WebAssembly binary into public/ort so the browser
// loads it from this site (no third-party CDN). Runs on install and build.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "node_modules/onnxruntime-web/dist");
const dest = join(root, "public/ort");
const files = ["ort-wasm-simd-threaded.wasm", "ort-wasm-simd-threaded.mjs"];

if (!existsSync(src)) {
  console.warn("[copy-ort-wasm] onnxruntime-web not installed yet; skipping");
  process.exit(0);
}
mkdirSync(dest, { recursive: true });
for (const f of files) copyFileSync(join(src, f), join(dest, f));
console.log(`[copy-ort-wasm] copied ${files.length} file(s) to public/ort`);
