export { INFERENCE_WASM_PATH } from "./inference-config";

export function supportsInferenceWorker(): boolean {
  return (
    typeof Worker === "function" &&
    typeof OffscreenCanvas === "function" &&
    typeof createImageBitmap === "function"
  );
}

export function createInferenceWorker(name: string) {
  return new Worker(new URL("./inference.worker.ts", import.meta.url), { name, type: "module" });
}
