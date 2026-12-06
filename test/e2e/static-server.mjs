// Tiny static server for the e2e build: node static-server.mjs <dir> <port>
// Serves `.xml` as XML and unknown paths with `404.html`, as GitHub Pages does.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const [root, port] = [process.argv[2], Number(process.argv[3])];
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".xml": "application/xml",
  ".txt": "text/plain",
};

createServer(async (req, res) => {
  const path = normalize(
    decodeURIComponent(new URL(req.url, "http://x").pathname),
  );
  let file = join(root, path);
  try {
    if ((await stat(file)).isDirectory()) file = join(file, "index.html");
    const body = await readFile(file);
    res.writeHead(200, {
      "content-type": types[extname(file)] ?? "application/octet-stream",
    });
    res.end(body);
  } catch {
    // Like GitHub Pages: unknown paths get the exported 404 page.
    const page = await readFile(join(root, "404.html")).catch(() => null);
    res.writeHead(404, { "content-type": types[".html"] });
    res.end(page ?? "not found");
  }
}).listen(port, "127.0.0.1", () => console.log(`serving ${root} on ${port}`));
