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
    throw new Error(`${format} invalide : ${err.message.split('\n')[0]}`);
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
  if (!READERS[from]) throw new Error(`Format d'entrée inconnu : ${from}. Choix : xml, json, yaml.`);
  if (!WRITERS[to]) throw new Error(`Format de sortie inconnu : ${to}. Choix : xml, json, yaml, xsd.`);
  if (!input || !input.trim()) throw new Error('Le texte à convertir est vide.');

  const tree = READERS[from](input);
  // XML et XSD ont besoin d'un seul élément racine : { "bibliotheque": { ... } }
  if (!tree || typeof tree !== 'object' || Array.isArray(tree) || Object.keys(tree).length !== 1) {
    throw new Error("Il faut exactement une clé racine, qui sera l'élément racine du XML.");
  }
  return WRITERS[to](tree);
}

module.exports = { convert };
