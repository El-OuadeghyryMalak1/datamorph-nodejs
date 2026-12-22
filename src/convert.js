// Les 4 conversions. L'XML est toujours validé par l'XSD :
//  - XML -> JSON/YAML : on valide l'entrée avant de convertir ;
//  - JSON/YAML -> XML : on valide l'XML reconstruit avant de le rendre.
const yaml = require('js-yaml');
const { xmlToObject, objectToXml } = require('./xml');
const { repeatableElements } = require('./xsd');
const { assertValid } = require('./validate');

// CORE_SCHEMA : garde les dates comme du texte (sinon "2026-12-10" devient un objet Date)
const YAML_OPTS = { schema: yaml.CORE_SCHEMA };

async function xmlToTree(xml, xsd) {
  await assertValid(xml, xsd, 'entrée');
  return xmlToObject(xml, repeatableElements(xsd));
}

async function treeToXml(tree, xsd) {
  const xml = objectToXml(tree);
  await assertValid(xml, xsd, 'sortie');
  return xml;
}

async function xmlToJson(xml, xsd) {
  return JSON.stringify(await xmlToTree(xml, xsd), null, 2) + '\n';
}

async function jsonToXml(json, xsd) {
  return treeToXml(JSON.parse(json), xsd);
}

async function xmlToYaml(xml, xsd) {
  return yaml.dump(await xmlToTree(xml, xsd), { ...YAML_OPTS, lineWidth: -1 });
}

async function yamlToXml(text, xsd) {
  return treeToXml(yaml.load(text, YAML_OPTS), xsd);
}

module.exports = { xmlToJson, jsonToXml, xmlToYaml, yamlToXml };
