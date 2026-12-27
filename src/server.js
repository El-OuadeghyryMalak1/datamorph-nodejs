// Interface web locale : node src/server.js  ->  http://localhost:3000
// Aucune dépendance en plus : module http de Node.
//   POST /api/convert   { from, to, input }  ->  { result }          (400 { error } si problème)
//   POST /api/validate  { xml, xsd }         ->  { valid, errors }   (400 { error } si vide)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { convert } = require('./convert');
const { validate } = require('./validate');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, '..', 'public');
const FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
};

function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 2_000_000) reject(new Error('Entrée trop grande (2 Mo maximum).'));
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(data));
      } catch {
        reject(new Error('Corps de requête invalide : JSON attendu.'));
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');

  if (req.method === 'GET' && FILES[pathname]) {
    const [file, type] = FILES[pathname];
    res.writeHead(200, { 'Content-Type': type });
    return res.end(fs.readFileSync(path.join(PUBLIC, file)));
  }

  try {
    if (req.method === 'POST' && pathname === '/api/convert') {
      const { from, to, input } = await readJsonBody(req);
      return sendJson(res, 200, { result: convert(from, to, input) });
    }
    if (req.method === 'POST' && pathname === '/api/validate') {
      const { xml, xsd } = await readJsonBody(req);
      return sendJson(res, 200, await validate(xml, xsd));
    }
  } catch (err) {
    return sendJson(res, 400, { error: err.message }); // 400 : erreur dans les données envoyées
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Introuvable');
});

if (require.main === module) {
  server.listen(PORT, '127.0.0.1', () => console.log(`Interface : http://localhost:${PORT}`));
}

module.exports = { server };
