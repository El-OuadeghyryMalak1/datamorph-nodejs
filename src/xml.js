// Parser XML <-> objet JavaScript.
// Convention : attribut = clé préfixée par "@", texte d'un élément qui a aussi
// des attributs = clé "#text".
const { XMLParser, XMLBuilder, XMLValidator } = require('fast-xml-parser');

const COMMON = {
  ignoreAttributes: false,
  attributeNamePrefix: '@',
  textNodeName: '#text',
};

// Pour la lisibilité : attributs (@...) d'abord, puis #text, puis les sous-éléments
// (l'ordre des sous-éléments, lui, est conservé tel quel).
function attributesFirst(node) {
  if (Array.isArray(node)) return node.map(attributesFirst);
  if (node === null || typeof node !== 'object') return node;
  const rank = (k) => (k.startsWith('@') ? 0 : k === '#text' ? 1 : 2);
  const keys = Object.keys(node).sort((a, b) => rank(a) - rank(b)); // tri stable
  return Object.fromEntries(keys.map((k) => [k, attributesFirst(node[k])]));
}

// Sans XSD, on vérifie au moins que le XML est bien formé (balises fermées, etc.)
function assertWellFormed(xml) {
  const result = XMLValidator.validate(xml);
  if (result !== true) {
    const { line, col, msg } = result.err;
    throw new Error(`XML mal formé, ligne ${line}${col ? `, colonne ${col}` : ''} : ${msg}`);
  }
}

function xmlToObject(xml, repeatable = new Set()) {
  const parser = new XMLParser({
    ...COMMON,
    ignoreDeclaration: true,
    parseTagValue: false,       // tout reste du texte (pas de 007 -> 7)
    parseAttributeValue: false,
    isArray: (name) => repeatable.has(name),
  });
  return attributesFirst(parser.parse(xml));
}

function objectToXml(obj) {
  const builder = new XMLBuilder({
    ...COMMON,
    format: true,
    indentBy: '  ',
    suppressEmptyNode: false,
  });
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + builder.build(obj);
}

module.exports = { assertWellFormed, xmlToObject, objectToXml };
