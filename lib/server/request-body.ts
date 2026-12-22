/** Read a bounded body without trusting Content-Length or buffering unbounded input. */
export class BodyReadError extends Error {
  readonly status: 400 | 408 | 413;
  constructor(status: 400 | 408 | 413, message: string) {
    super(message);
    this.status = status;
  }
}

export async function readBoundedBody(request: Request, limit: number, timeoutMs = 12_000): Promise<Buffer<ArrayBuffer>> {
  const length = request.headers.get("content-length");
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > limit)) {
    throw new BodyReadError(413, "Anfrage ist zu groß");
  }
  if (!request.body) return Buffer.alloc(0);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  let timedOut = false;
  const cancel = () => { void reader.cancel().catch(() => {}); };
  const timer = setTimeout(() => { timedOut = true; cancel(); }, timeoutMs);
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (timedOut) throw new BodyReadError(408, "Anfrage hat zu lange gedauert");
      if (done) return Buffer.concat(chunks, size);
      size += value.byteLength;
      if (size > limit) {
        cancel();
        throw new BodyReadError(413, "Anfrage ist zu groß");
      }
      chunks.push(value);
    }
  } catch (error) {
    if (error instanceof BodyReadError) throw error;
    throw new BodyReadError(timedOut ? 408 : 400, timedOut ? "Anfrage hat zu lange gedauert" : "Anfrage konnte nicht gelesen werden");
  } finally {
    clearTimeout(timer);
    reader.releaseLock();
  }
}
