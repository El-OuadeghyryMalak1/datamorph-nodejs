// Petite interface web locale : node src/server.js  ->  http://localhost:3000
// Aucune dépendance en plus : module http de Node.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { xmlToJson, jsonToXml, xmlToYaml, yamlToXml } = require('./convert');

const ROOT = path.join(__dirname, '..');
const PORT = process.env.PORT || 3000;
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');

const MODES = { xml2json: xmlToJson, json2xml: jsonToXml, xml2yaml: xmlToYaml, yaml2xml: yamlToXml };
const FILES = {
  '/': ['public/index.html', 'text/html; charset=utf-8'],
  '/app.js': ['public/app.js', 'text/javascript; charset=utf-8'],
  '/style.css': ['public/style.css', 'text/css; charset=utf-8'],
};

function send(res, status, type, body) {
  res.writeHead(status, { 'Content-Type': type });
  res.end(body);
}
const sendJson = (res, status, obj) => send(res, status, 'application/json; charset=utf-8', JSON.stringify(obj));

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => {
      data += c;
      if (data.length > 2_000_000) reject(new Error('Entrée trop grande'));
    });
    req.on('end', () => resolve(data));
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (req.method === 'GET' && FILES[url.pathname]) {
      const [file, type] = FILES[url.pathname];
      return send(res, 200, type, read(file));
    }


    if (req.method === 'POST' && url.pathname === '/api/convert') {
      const { mode, text, xsd } = JSON.parse(await readBody(req));
      if (!MODES[mode]) return sendJson(res, 400, { ok: false, error: `Conversion inconnue : ${mode}` });
      if (!text || !text.trim()) return sendJson(res, 400, { ok: false, error: 'Le texte à convertir est vide.' });
      try {
        return sendJson(res, 200, { ok: true, result: await MODES[mode](text, xsd) });
      } catch (err) {
        return sendJson(res, 400, { ok: false, error: err.message }); // 400 : erreur dans les données envoyées
      }
    }

    send(res, 404, 'text/plain; charset=utf-8', 'Introuvable');
  } catch (err) {
    sendJson(res, 500, { ok: false, error: err.message });
  }
});

if (require.main === module) {
  server.listen(PORT, '127.0.0.1', () => console.log(`Interface : http://localhost:${PORT}`));
}

module.exports = { server };
