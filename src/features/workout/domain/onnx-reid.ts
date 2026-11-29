// Re-ID feature extraction via OSNet ONNX for persistent single-target tracking

export const REID_MODEL_IO = {
  inputWidth: 128,
  inputHeight: 256,
  mean: [0.485, 0.456, 0.406] as const,
  std: [0.229, 0.224, 0.225] as const,
};

export interface BoundingBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function cosineSimilarity(
  v1: Float32Array | null | undefined,
  v2: Float32Array | null | undefined,
): number {
  if (!v1 || !v2 || v1.length === 0 || v2.length === 0 || v1.length !== v2.length) {
    return 0;
  }
  let dot = 0;
  let norm1 = 0;
  let norm2 = 0;
  for (let i = 0; i < v1.length; i += 1) {
    const a = v1[i]!;
    const b = v2[i]!;
    dot += a * b;
    norm1 += a * a;
    norm2 += b * b;
  }
  const denom = Math.sqrt(norm1) * Math.sqrt(norm2);
  if (denom < 1e-6) {
    return 0;
  }
  return Math.min(1, Math.max(-1, dot / denom));
}

export function l2Normalize(v: Float32Array): Float32Array {
  let sumSq = 0;
  for (let i = 0; i < v.length; i += 1) {
    sumSq += v[i]! * v[i]!;
  }
  const norm = Math.sqrt(sumSq);
  if (norm < 1e-6) {
    return v;
  }
  const invNorm = 1 / norm;
  for (let i = 0; i < v.length; i += 1) {
    v[i] = v[i]! * invNorm;
  }
  return v;
}

export function normaliseReidCrop(
  imageData: ImageData,
  out?: Float32Array,
): Float32Array {
  const { data } = imageData;
  const pixels = imageData.width * imageData.height;
  const tensor = out?.length === pixels * 3 ? out : new Float32Array(pixels * 3);
  const inv255 = 1 / 255;

  const meanR = REID_MODEL_IO.mean[0];
  const meanG = REID_MODEL_IO.mean[1];
  const meanB = REID_MODEL_IO.mean[2];
  const stdR = REID_MODEL_IO.std[0];
  const stdG = REID_MODEL_IO.std[1];
  const stdB = REID_MODEL_IO.std[2];

  for (let i = 0; i < pixels; i += 1) {
    const offset = i * 4;
    const r = data[offset]! * inv255;
    const g = data[offset + 1]! * inv255;
    const b = data[offset + 2]! * inv255;

    tensor[i] = (r - meanR) / stdR;
    tensor[pixels + i] = (g - meanG) / stdG;
    tensor[pixels * 2 + i] = (b - meanB) / stdB;
  }

  return tensor;
}

type OrtModule = typeof import("onnxruntime-web");
type OrtSession = Awaited<ReturnType<OrtModule["InferenceSession"]["create"]>>;

export class ONNXReIDExtractor {
  private canvas: OffscreenCanvas;
  private ctx: OffscreenCanvasRenderingContext2D | null;
  private inputBuffer: Float32Array;
  private inputName = "images";

  constructor(
    private readonly ort: OrtModule,
    private readonly session: OrtSession,
  ) {
    this.canvas = new OffscreenCanvas(REID_MODEL_IO.inputWidth, REID_MODEL_IO.inputHeight);
    this.ctx = this.canvas.getContext("2d", { willReadFrequently: true });
    if (this.ctx) {
      this.ctx.imageSmoothingEnabled = true;
      this.ctx.imageSmoothingQuality = "high";
    }
    this.inputBuffer = new Float32Array(
      REID_MODEL_IO.inputWidth * REID_MODEL_IO.inputHeight * 3,
    );
    this.inputName = session.inputNames?.[0] ?? "images";
  }

  async extract(
    sourceBitmapOrCanvas: ImageBitmap | OffscreenCanvas,
    bbox: BoundingBox,
  ): Promise<Float32Array | null> {
    if (!this.ctx) {
      return null;
    }

    const { x1, y1, x2, y2 } = bbox;
    const cropW = Math.max(1, x2 - x1);
    const cropH = Math.max(1, y2 - y1);

    if (cropW < 15 || cropH < 15) {
      return null;
    }

    // Draw cropped bounding box resized into 128x256 canvas
    this.ctx.drawImage(
      sourceBitmapOrCanvas,
      x1,
      y1,
      cropW,
      cropH,
      0,
      0,
      REID_MODEL_IO.inputWidth,
      REID_MODEL_IO.inputHeight,
    );

    const imgData = this.ctx.getImageData(
      0,
      0,
      REID_MODEL_IO.inputWidth,
      REID_MODEL_IO.inputHeight,
    );

    const tensorData = normaliseReidCrop(imgData, this.inputBuffer);
    const tensor = new this.ort.Tensor("float32", tensorData, [
      1,
      3,
      REID_MODEL_IO.inputHeight,
      REID_MODEL_IO.inputWidth,
    ]);

    try {
      const output = await this.session.run({ [this.inputName]: tensor });
      const firstOut = Object.values(output)[0];
      if (!firstOut) {
        return null;
      }
      const rawFeat = new Float32Array(firstOut.data as Float32Array);
      return l2Normalize(rawFeat);
    } catch (err) {
      console.warn("[ReID] Feature extraction failed:", err);
      return null;
    }
  }

  dispose(): void {
    this.ctx = null;
  }
}
