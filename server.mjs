import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, extname, resolve, sep } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), 'dist');
const types = {
  '.html':'text/html', '.css':'text/css', '.js':'text/javascript',
  '.json':'application/json', '.xml':'application/xml', '.txt':'text/plain', '.svg':'image/svg+xml', '.woff2':'font/woff2', '.webp':'image/webp', '.png':'image/png', '.jpg':'image/jpeg', '.mp4':'video/mp4',
};
const portArg = process.argv.indexOf("--port");
const port = Number((portArg >= 0 && process.argv[portArg + 1]) || process.env.PORT || 4173);
createServer(async (request,response) => {
  try {
    const url = new URL(request.url, 'http://localhost');
    const pathname = decodeURIComponent(url.pathname);
    const resource = extname(pathname) ? pathname : pathname.replace(/\/$/, '') + '/index.html';
    const file = resolve(root, '.' + resource);
    const type = types[extname(file)];
    if (!file.startsWith(root + sep) || !type || !['GET','HEAD'].includes(request.method)) {
      response.writeHead(404).end('Not found');
      return;
    }
    const body = await readFile(file);
    const headers = {'Content-Type':type,'Content-Length':body.length,'X-Content-Type-Options':'nosniff'};
    const range = type === 'video/mp4' ? request.headers.range : undefined;
    if (type === 'video/mp4') headers['Accept-Ranges'] = 'bytes';
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      const start = match?.[1] ? Number(match[1]) : Math.max(0, body.length - Number(match?.[2]));
      const end = match?.[1] && match[2] ? Math.min(Number(match[2]), body.length - 1) : body.length - 1;
      if (!match || !Number.isSafeInteger(start) || start > end) {
        response.writeHead(416, {'Content-Range':`bytes */${body.length}`}).end();
        return;
      }
      response.writeHead(206, {...headers,'Content-Length':end-start+1,'Content-Range':`bytes ${start}-${end}/${body.length}`});
      response.end(request.method === 'HEAD' ? undefined : body.subarray(start,end+1));
      return;
    }
    response.writeHead(200, headers);
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch {
    response.writeHead(404).end('Not found');
  }
}).listen(port,'0.0.0.0', () => console.log(`ORRION running at http://localhost:${port}`));
