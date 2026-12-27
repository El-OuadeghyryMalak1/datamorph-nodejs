const { XMLParser, XMLBuilder, XMLValidator } = require('fast-xml-parser');

const COMMON = {
  ignoreAttributes: false,
  attributeNamePrefix: '@',
  textNodeName: '#text',
};

function attributesFirst(node) {
  if (Array.isArray(node)) return node.map(attributesFirst);
  if (node === null || typeof node !== 'object') return node;
  const rank = (k) => (k.startsWith('@') ? 0 : k === '#text' ? 1 : 2);
  const keys = Object.keys(node).sort((a, b) => rank(a) - rank(b));
  return Object.fromEntries(keys.map((k) => [k, attributesFirst(node[k])]));
}

function assertWellFormed(xml) {
  const result = XMLValidator.validate(xml);
  if (result !== true) {
    const { line, col, msg } = result.err;
    throw new Error(`Invalid XML. Line ${line}${col ? `, column ${col}` : ''}: ${msg}`);
  }
}

function xmlToObject(xml, repeatable = new Set()) {
  const parser = new XMLParser({
    ...COMMON,
    ignoreDeclaration: true,
    parseTagValue: false,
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
