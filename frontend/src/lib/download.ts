/** A file for the visitor to save. */
export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** These files in a zip archive for the visitor to save, compressed in a worker. */
export function downloadZip(
  files: { path: string; content: string }[],
  filename: string,
): Promise<void> {
  return new Promise((resolve) => {
    const worker = new Worker(new URL("../workers/zip.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = (ev: MessageEvent<{ buffer: ArrayBuffer }>) => {
      triggerDownload(new Blob([ev.data.buffer], { type: "application/zip" }), filename);
      worker.terminate();
      resolve();
    };
    worker.onerror = () => {
      worker.terminate();
      resolve();
    };
    worker.postMessage({ files });
  });
}
