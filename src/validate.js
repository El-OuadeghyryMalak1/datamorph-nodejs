// Validation d'un document XML contre un XSD (libxml2 compilé en WebAssembly,
// donc rien à installer à part `npm install`).
const { validateXML } = require('xmllint-wasm');

async function validate(xml, xsd, fileName = 'document.xml') {
  const result = await validateXML({
    xml: [{ fileName, contents: xml }],
    schema: [xsd],
  });
  const errors = (result.errors || []).map((e) => e.message || e.rawMessage || String(e));
  return { valid: result.valid, errors };
}

async function assertValid(xml, xsd, label) {
  const { valid, errors } = await validate(xml, xsd, `${label}.xml`);
  if (!valid) {
    throw new Error(`XML invalide (${label}) :\n  - ${errors.join('\n  - ')}`);
  }
}

module.exports = { validate, assertValid };
