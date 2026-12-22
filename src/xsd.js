// Lit le schéma XSD et en tire une information utile à la conversion :
// quels éléments peuvent se répéter (maxOccurs > 1 ou "unbounded").
// Ces éléments seront TOUJOURS des tableaux en JSON/YAML, même s'il n'y en a qu'un.
const { XMLParser } = require('fast-xml-parser');

function repeatableElements(xsdText) {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@',
    removeNSPrefix: true, // xs:element -> element
  });
  const tree = parser.parse(xsdText);
  const repeatable = new Set();

  (function walk(node) {
    if (Array.isArray(node)) return node.forEach(walk);
    if (node === null || typeof node !== 'object') return;
    for (const [key, value] of Object.entries(node)) {
      if (key === 'element') {
        for (const el of [].concat(value)) {
          const max = el['@maxOccurs'];
          if (el['@name'] && max !== undefined && (max === 'unbounded' || Number(max) > 1)) {
            repeatable.add(el['@name']);
          }
        }
      }
      walk(value);
    }
  })(tree);

  return repeatable;
}

module.exports = { repeatableElements };
