// Validation d'un document XML contre un XSD (libxml2 compilé en WebAssembly,
// donc rien à installer à part `npm install`, et aucun accès aux fichiers du serveur).
const { validateXML } = require('xmllint-wasm');

async function validate(xml, xsd) {
  if (!xml || !xml.trim()) throw new Error('The XML document is empty.');
  if (!xsd || !xsd.trim()) throw new Error('The XSD schema is empty.');
  const result = await validateXML({
    xml: [{ fileName: 'document.xml', contents: xml }],
    schema: [xsd],
  });
  const errors = (result.errors || []).map((e) =>
    (e.loc ? `Line ${e.loc.lineNumber}: ` : '') + (e.message || e.rawMessage || String(e)));
  return { valid: result.valid, errors };
}

module.exports = { validate };
