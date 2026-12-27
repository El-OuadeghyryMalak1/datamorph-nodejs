// Conversion d'un format vers un autre, en passant par un arbre d'objets JavaScript :
//   texte (DE : xml | json | yaml)  ->  arbre  ->  texte (VERS : xml | json | yaml | xsd)
const yaml = require('js-yaml');
const { assertWellFormed, xmlToObject, objectToXml } = require('./xml');
const { generateXsd } = require('./xsd');

// CORE_SCHEMA : garde les dates comme du texte (sinon "2026-12-10" devient un objet Date)
const YAML_OPTS = { schema: yaml.CORE_SCHEMA };

// Une erreur de syntaxe JSON/YAML est signalée avec le nom du format.
function parse(format, load, text) {
  try {
    return load(text);
  } catch (err) {
    throw new Error(`Invalid ${format}: ${err.message.split('\n')[0]}`);
  }
}

const READERS = {
  xml: (text) => {
    assertWellFormed(text);
    return xmlToObject(text);
  },
  json: (text) => parse('JSON', JSON.parse, text),
  yaml: (text) => parse('YAML', (t) => yaml.load(t, YAML_OPTS), text),
};

const WRITERS = {
  xml: objectToXml,
  json: (tree) => JSON.stringify(tree, null, 2) + '\n',
  yaml: (tree) => yaml.dump(tree, { ...YAML_OPTS, lineWidth: -1 }),
  xsd: generateXsd,
};

function convert(from, to, input) {
  if (!READERS[from]) throw new Error(`Unknown source format: ${from}. Choose xml, json or yaml.`);
  if (!WRITERS[to]) throw new Error(`Unknown target format: ${to}. Choose xml, json, yaml or xsd.`);
  if (!input || !input.trim()) throw new Error('The input is empty.');

  const tree = READERS[from](input);
  // XML et XSD ont besoin d'un seul élément racine : { "bibliotheque": { ... } }
  if (!tree || typeof tree !== 'object' || Array.isArray(tree) || Object.keys(tree).length !== 1) {
    throw new Error('Exactly one root key is required: it becomes the root element of the XML.');
  }
  return WRITERS[to](tree);
}

module.exports = { convert };
