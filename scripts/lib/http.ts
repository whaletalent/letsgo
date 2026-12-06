// Minimal JSON GET with a timeout. Scripts take it as a parameter (`Get`) so
// tests can pass a fake and never touch the network.
export type Get = (
  url: string,
  headers?: Record<string, string>,
) => Promise<unknown>;

const TIMEOUT_MS = 15_000;

export const getJson: Get = async (url, headers) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { accept: "application/json", ...headers },
      signal: controller.signal,
    });
    // The message carries only the status: URLs and headers may hold secrets.
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as unknown;
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error(`Request timed out after ${TIMEOUT_MS / 1000}s`, {
        cause: error,
      });
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
};
