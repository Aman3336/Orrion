import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { gzip } from 'node:zlib';
import { promisify } from 'node:util';

const compress = promisify(gzip);
const compressed = new Map();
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
    const info = await stat(file);
    const tag = 'W/"' + info.size + '-' + info.mtimeMs + '"';
    const media = /^(image|font|video)\//.test(type);
    const headers = {
      'Content-Type':type, 'X-Content-Type-Options':'nosniff', ETag:tag,
      'Cache-Control':media ? 'private, max-age=3600' : 'private, no-cache',
      'Vary':'Accept-Encoding'
    };
    if (request.headers['if-none-match'] === tag) {
      response.writeHead(304,headers).end();
      return;
    }
    const zipped = !media && info.size > 1024 && /(?:^|,)\s*gzip\s*(?:,|$)/i.test(request.headers['accept-encoding'] || '');
    let body;
    if (zipped) {
      headers['Content-Encoding'] = 'gzip';
      const entry = compressed.get(file);
      if (entry?.tag === tag) body = entry.body;
      else {
        body = await compress(await readFile(file), {level:4});
        if (compressed.size >= 96) compressed.delete(compressed.keys().next().value);
        compressed.set(file,{tag,body});
      }
    } else body = await readFile(file);
    headers['Content-Length'] = body.length;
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
