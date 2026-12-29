import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
  computeTargetDimensions,
  prepareUploadImage,
} from "./prepare-upload-image";

function createSizedFile(bytes: number, name: string, type: string): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

describe("computeTargetDimensions", () => {
  it("keeps dimensions unchanged when within maxEdge", () => {
    expect(computeTargetDimensions(1200, 800, 2048)).toEqual({
      width: 1200,
      height: 800,
    });
  });

  it("scales down landscape images preserving aspect ratio", () => {
    expect(computeTargetDimensions(4096, 2048, 2048)).toEqual({
      width: 2048,
      height: 1024,
    });
  });

  it("scales down portrait images preserving aspect ratio", () => {
    expect(computeTargetDimensions(1500, 3000, 1500)).toEqual({
      width: 750,
      height: 1500,
    });
  });
});

describe("prepareUploadImage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("skips non-image files", async () => {
    const createBitmap = vi.fn();
    vi.stubGlobal("createImageBitmap", createBitmap);

    const file = createSizedFile(100_000, "report.pdf", "application/pdf");
    const result = await prepareUploadImage(file);

    expect(result).toBe(file);
    expect(createBitmap).not.toHaveBeenCalled();
  });

  it.each(["image/gif", "image/apng", "image/svg+xml"])(
    "skips animated or vector image type %s",
    async (mimeType) => {
      const createBitmap = vi.fn();
      vi.stubGlobal("createImageBitmap", createBitmap);

      const file = createSizedFile(100_000, "anim.gif", mimeType);
      const result = await prepareUploadImage(file);

      expect(result).toBe(file);
      expect(createBitmap).not.toHaveBeenCalled();
    },
  );

  it("skips files at or below minBytesToCompress", async () => {
    const createBitmap = vi.fn();
    vi.stubGlobal("createImageBitmap", createBitmap);

    const file = createSizedFile(48 * 1024, "small.png", "image/png");
    const result = await prepareUploadImage(file);

    expect(result).toBe(file);
    expect(createBitmap).not.toHaveBeenCalled();
  });

  it("compresses large PNGs to WebP and caps the longest edge", async () => {
    const close = vi.fn();
    const drawImage = vi.fn();
    const convertToBlob = vi
      .fn()
      .mockResolvedValue(
        new Blob([new Uint8Array(20_000)], { type: "image/webp" }),
      );
    const createdCanvasSizes: Array<{ width: number; height: number }> = [];

    vi.stubGlobal(
      "createImageBitmap",
      vi.fn().mockResolvedValue({ width: 3200, height: 1600, close }),
    );
    vi.stubGlobal(
      "OffscreenCanvas",
      class MockOffscreenCanvas {
        width: number;
        height: number;
        constructor(width: number, height: number) {
          this.width = width;
          this.height = height;
          createdCanvasSizes.push({ width, height });
        }
        getContext() {
          return {
            imageSmoothingEnabled: false,
            imageSmoothingQuality: "low",
            drawImage,
          };
        }
        convertToBlob = convertToBlob;
      },
    );

    const file = createSizedFile(200_000, "Retina Screenshot.png", "image/png");
    const result = await prepareUploadImage(file);

    expect(result).not.toBe(file);
    expect(result.name).toBe("Retina Screenshot.webp");
    expect(result.type).toBe("image/webp");
    expect(result.size).toBe(20_000);
    expect(createdCanvasSizes).toEqual([{ width: 2048, height: 1024 }]);
    expect(convertToBlob).toHaveBeenCalledWith({
      type: "image/webp",
      quality: 0.85,
    });
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("returns original file when compressed output saves less than 10%", async () => {
    const close = vi.fn();
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn().mockResolvedValue({ width: 1024, height: 768, close }),
    );
    vi.stubGlobal(
      "OffscreenCanvas",
      class MockOffscreenCanvas {
        getContext() {
          return {
            imageSmoothingEnabled: false,
            imageSmoothingQuality: "low",
            drawImage: vi.fn(),
          };
        }
        convertToBlob = vi
          .fn()
          .mockResolvedValue(
            new Blob([new Uint8Array(95_000)], { type: "image/webp" }),
          );
      },
    );

    const file = createSizedFile(100_000, "already-small.webp", "image/webp");
    const result = await prepareUploadImage(file);

    expect(result).toBe(file);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("returns original file if decoding or encoding throws", async () => {
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn().mockRejectedValue(new Error("corrupt image")),
    );
    vi.stubGlobal(
      "OffscreenCanvas",
      class MockOffscreenCanvas {
        getContext() {
          return null;
        }
      },
    );

    const file = createSizedFile(100_000, "broken.png", "image/png");
    const result = await prepareUploadImage(file);

    expect(result).toBe(file);
  });
});
