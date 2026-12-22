const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const { xmlToJson, jsonToXml, xmlToYaml, yamlToXml } = require('../src/convert');
const { xmlToObject } = require('../src/xml');
const { repeatableElements } = require('../src/xsd');
const { validate } = require('../src/validate');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'samples', f), 'utf8');
const xsd = read('etml.xsd');
const xml = read('journal.xml');

const sameDocument = (a, b) =>
  assert.deepEqual(xmlToObject(a, repeatableElements(xsd)), xmlToObject(b, repeatableElements(xsd)));

test("l'XSD indique que <seance> est répétable", () => {
  assert.deepEqual([...repeatableElements(xsd)], ['seance']);
});

test('XML -> JSON : attributs en @, texte en #text, séances en tableau', async () => {
  const json = JSON.parse(await xmlToJson(xml, xsd));
  const seances = json.journalseance.seance;
  assert.equal(seances.length, 3);
  assert.equal(seances[0]['@type'], 'course');
  assert.deepEqual(seances[0].distance, { '@unite': 'km', '#text': '8.5' });
  assert.equal(seances[1].commentaires, undefined); // optionnel, absent
});

test('aller-retour XML -> JSON -> XML : même document, XML valide', async () => {
  const back = await jsonToXml(await xmlToJson(xml, xsd), xsd);
  assert.equal((await validate(back, xsd)).valid, true);
  sameDocument(xml, back);
});

test('aller-retour XML -> YAML -> XML : même document, XML valide', async () => {
  const yml = await xmlToYaml(xml, xsd);
  const back = await yamlToXml(yml, xsd);
  assert.equal((await validate(back, xsd)).valid, true);
  sameDocument(xml, back);
});

test("une seule séance reste un tableau (grâce à maxOccurs de l'XSD)", async () => {
  const first = xml.match(/<seance[\s\S]*?<\/seance>/)[0];
  const one = xml.replace(/<seance[\s\S]*<\/seance>/, first);
  const json = JSON.parse(await xmlToJson(one, xsd));
  assert.ok(Array.isArray(json.journalseance.seance));
  assert.equal(json.journalseance.seance.length, 1);
});

test('XML invalide (type hors énumération) : refusé avec un message', async () => {
  await assert.rejects(xmlToJson(read('journal-invalide.xml'), xsd), /XML invalide.*natation/s);
});

test('JSON qui donnerait un XML invalide (attribut obligatoire manquant) : refusé', async () => {
  const json = JSON.parse(await xmlToJson(xml, xsd));
  delete json.journalseance.seance[0]['@date'];
  await assert.rejects(jsonToXml(JSON.stringify(json), xsd), /XML invalide.*date/s);
});
