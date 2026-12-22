// Les 4 conversions. L'XSD est optionnel ; s'il est fourni :
//  - XML -> JSON/YAML : on valide l'entrée avant de convertir ;
//  - JSON/YAML -> XML : on valide l'XML reconstruit avant de le rendre.
const yaml = require('js-yaml');
const { assertWellFormed, xmlToObject, objectToXml } = require('./xml');
const { repeatableElements } = require('./xsd');
const { assertValid } = require('./validate');

// CORE_SCHEMA : garde les dates comme du texte (sinon "2026-12-10" devient un objet Date)
const YAML_OPTS = { schema: yaml.CORE_SCHEMA };

const hasXsd = (xsd) => Boolean(xsd && xsd.trim());

async function xmlToTree(xml, xsd) {
  if (!hasXsd(xsd)) {
    assertWellFormed(xml);
    return xmlToObject(xml);
  }
  await assertValid(xml, xsd, 'entrée');
  return xmlToObject(xml, repeatableElements(xsd));
}

async function treeToXml(tree, xsd) {
  if (tree === null || typeof tree !== 'object' || Array.isArray(tree) || Object.keys(tree).length !== 1) {
    throw new Error("Il faut exactement une clé racine, qui sera l'élément racine du XML.");
  }
  const xml = objectToXml(tree);
  if (hasXsd(xsd)) await assertValid(xml, xsd, 'sortie');
  return xml;
}

// Le texte reçu devient un arbre ; une erreur de syntaxe est signalée avec le nom du format.
function parse(format, load, text) {
  try {
    return load(text);
  } catch (err) {
    throw new Error(`${format} invalide : ${err.message.split('\n')[0]}`);
  }
}

async function xmlToJson(xml, xsd) {
  return JSON.stringify(await xmlToTree(xml, xsd), null, 2) + '\n';
}

async function jsonToXml(json, xsd) {
  return treeToXml(parse('JSON', JSON.parse, json), xsd);
}

async function xmlToYaml(xml, xsd) {
  return yaml.dump(await xmlToTree(xml, xsd), { ...YAML_OPTS, lineWidth: -1 });
}

async function yamlToXml(text, xsd) {
  return treeToXml(parse('YAML', (t) => yaml.load(t, YAML_OPTS), text), xsd);
}

module.exports = { xmlToJson, jsonToXml, xmlToYaml, yamlToXml };
