import { expect, test } from "@playwright/test";

test("measures synthetic compression and prefers the smallest compliant texture candidate", async ({
  page,
}) => {
  test.skip(
    process.env.RICHTIME_PREVIEW === "1",
    "Source-module compression measurements run against Vite development.",
  );
  await page.goto("/");

  const measurements = await page.evaluate(async () => {
    type Measurement = {
      name: string;
      inputType: string;
      inputBytes: number;
      outputBytes: number;
      outputType: string;
      width: number;
      height: number;
      ratio: number;
    };
    const moduleUrl = "/src/lib/" + "image-upload.ts";
    const mod = (await import(
      /* @vite-ignore */ moduleUrl
    )) as typeof import("../src/lib/image-upload");

    async function sourceFile(
      name: string,
      width: number,
      height: number,
      draw: (context: CanvasRenderingContext2D) => void,
      type: "image/jpeg" | "image/png",
    ) {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("canvas unavailable");
      draw(context);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (result) =>
            result ? resolve(result) : reject(new Error("fixture encode")),
          type,
          0.95,
        );
      });
      return new File(
        [blob],
        `${name}.${type === "image/png" ? "png" : "jpg"}`,
        {
          type,
        },
      );
    }

    const cases: Array<{
      name: string;
      width: number;
      height: number;
      type: "image/jpeg" | "image/png";
      draw: (context: CanvasRenderingContext2D) => void;
    }> = [
      {
        name: "photograph",
        width: 1800,
        height: 1200,
        type: "image/jpeg",
        draw(context) {
          const gradient = context.createLinearGradient(0, 0, 1800, 1200);
          gradient.addColorStop(0, "#f6d365");
          gradient.addColorStop(0.5, "#d97706");
          gradient.addColorStop(1, "#3b82f6");
          context.fillStyle = gradient;
          context.fillRect(0, 0, 1800, 1200);
          for (let i = 0; i < 9000; i++) {
            const shade = (i * 97) % 256;
            context.fillStyle = `rgba(${shade},${(shade * 3) % 256},${(shade * 7) % 256},0.28)`;
            context.fillRect((i * 131) % 1800, (i * 83) % 1200, 8, 8);
          }
        },
      },
      {
        name: "detailed-texture",
        width: 2000,
        height: 1000,
        type: "image/png",
        draw(context) {
          context.fillStyle = "#171717";
          context.fillRect(0, 0, 2000, 1000);
          for (let y = 0; y < 1000; y += 10) {
            for (let x = 0; x < 2000; x += 10) {
              const value = ((x * 11 + y * 17) % 180) + 40;
              context.fillStyle = `rgb(${value},${value / 2},${255 - value})`;
              context.fillRect(x, y, 9, 9);
            }
          }
        },
      },
      {
        name: "text",
        width: 1600,
        height: 900,
        type: "image/png",
        draw(context) {
          context.fillStyle = "#ffffff";
          context.fillRect(0, 0, 1600, 900);
          context.fillStyle = "#1f2937";
          context.font = "bold 96px sans-serif";
          context.fillText("Richtime 123", 120, 220);
          context.font = "48px sans-serif";
          context.fillText("مرحبا بالكتالوج", 120, 340);
          for (let x = 0; x < 1600; x += 20) context.fillRect(x, 500, 10, 300);
        },
      },
      {
        name: "transparency",
        width: 1000,
        height: 1400,
        type: "image/png",
        draw(context) {
          context.clearRect(0, 0, 1000, 1400);
          context.fillStyle = "rgba(220,38,38,0.82)";
          context.beginPath();
          context.arc(500, 700, 420, 0, Math.PI * 2);
          context.fill();
        },
      },
      {
        name: "portrait",
        width: 600,
        height: 1800,
        type: "image/jpeg",
        draw(context) {
          const gradient = context.createLinearGradient(0, 0, 600, 1800);
          gradient.addColorStop(0, "#111827");
          gradient.addColorStop(1, "#f97316");
          context.fillStyle = gradient;
          context.fillRect(0, 0, 600, 1800);
        },
      },
    ];

    const results: Measurement[] = [];
    for (const fixture of cases) {
      const source = await sourceFile(
        fixture.name,
        fixture.width,
        fixture.height,
        fixture.draw,
        fixture.type,
      );
      const prepared = await mod.prepareImage(source);
      results.push({
        name: fixture.name,
        inputType: source.type,
        inputBytes: source.size,
        outputBytes: prepared.bytes,
        outputType: prepared.format,
        width: prepared.width,
        height: prepared.height,
        ratio: source.size > 0 ? (1 - prepared.bytes / source.size) * 100 : 0,
      });
    }

    const corrupted = await mod
      .prepareImage(
        new File(["not an image"], "corrupted.png", { type: "image/png" }),
      )
      .then(
        () => false,
        () => true,
      );
    if (!corrupted) throw new Error("corrupted image was accepted");
    const controller = new AbortController();
    controller.abort();
    await mod
      .directUpload(
        {
          ticketId: "ticket",
          publicId: "richtime/dev/test",
          cloudName: "richtime-test",
          apiKey: "key",
          timestamp: 1,
          signature: "signature",
          folder: "richtime/dev",
          endpoint:
            "https://api.cloudinary.com/v1_1/richtime-test/image/upload",
          allowedFormats: ["jpg", "png", "webp"],
          authorizationExpiresAt: Date.now() + 60_000,
          signatureExpiresAt: Date.now() + 60_000,
        },
        await mod.prepareImage(
          await sourceFile(
            "cancel",
            32,
            32,
            (context) => {
              context.fillStyle = "#ffffff";
              context.fillRect(0, 0, 32, 32);
            },
            "image/png",
          ),
        ),
        { signal: controller.signal },
      )
      .then(
        () => {
          throw new Error("pre-aborted upload was accepted");
        },
        (error: unknown) =>
          error instanceof DOMException && error.name === "AbortError",
      );
    return results;
  });

  for (const measurement of measurements) {
    expect(measurement.outputBytes).toBeGreaterThan(0);
    expect(measurement.outputBytes).toBeLessThanOrEqual(500 * 1024);
  }
  const detailedTexture = measurements.find(
    (item) => item.name === "detailed-texture",
  );
  expect(detailedTexture).toBeDefined();
  expect(detailedTexture?.outputBytes).toBeLessThan(175617);
  expect(detailedTexture?.outputBytes).toBeLessThan(336628);
  expect(detailedTexture?.outputBytes).toBeLessThanOrEqual(250 * 1024);
  expect(measurements.some((item) => item.outputType === "image/png")).toBe(
    true,
  );
  console.log(
    "Phase 06.3 image compression:",
    measurements
      .map(
        (item) =>
          `${item.name} ${item.outputType} ${item.outputBytes} B (${item.ratio.toFixed(1)}% smaller)`,
      )
      .join("; "),
  );
});
