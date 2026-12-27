const test = require('node:test');
const assert = require('node:assert/strict');

const { convert } = require('../src/convert');
const { validate } = require('../src/validate');
const { xmlToObject } = require('../src/xml');

const XML = `<bibliotheque>
  <livre annee="1965"><titre>Dune</titre><prix devise="MAD">120.50</prix></livre>
  <livre annee="1943"><titre>Le Petit Prince</titre><prix devise="EUR">8</prix></livre>
</bibliotheque>`;

const sameDocument = (a, b) => assert.deepEqual(xmlToObject(a), xmlToObject(b));

test('XML -> JSON : attributs en @, texte en #text, éléments répétés en tableau', () => {
  const livres = JSON.parse(convert('xml', 'json', XML)).bibliotheque.livre;
  assert.equal(livres.length, 2);
  assert.equal(livres[0]['@annee'], '1965');
  assert.deepEqual(livres[0].prix, { '@devise': 'MAD', '#text': '120.50' });
});

test('aller-retour XML -> JSON -> XML : même document', () => {
  sameDocument(XML, convert('json', 'xml', convert('xml', 'json', XML)));
});

test('aller-retour XML -> YAML -> XML : même document', () => {
  sameDocument(XML, convert('yaml', 'xml', convert('xml', 'yaml', XML)));
});

test('JSON -> YAML -> JSON : même contenu', () => {
  const json = convert('xml', 'json', XML);
  assert.deepEqual(JSON.parse(convert('yaml', 'json', convert('json', 'yaml', json))), JSON.parse(json));
});

test('XML -> XSD : le schéma généré valide le XML de départ', async () => {
  const xsd = convert('xml', 'xsd', XML);
  assert.match(xsd, /name="livre" maxOccurs="unbounded"/);
  assert.match(xsd, /name="annee" type="xs:integer" use="required"/);
  assert.match(xsd, /base="xs:decimal"/);
  assert.equal((await validate(XML, xsd)).valid, true);
});

test('YAML -> XSD : élément optionnel (minOccurs="0") quand il manque parfois', async () => {
  const yml = 'carnet:\n  contact:\n    - nom: Ali\n      tel: "0600"\n    - nom: Sara\n';
  const xsd = convert('yaml', 'xsd', yml);
  assert.match(xsd, /name="tel" minOccurs="0"/);
  assert.equal((await validate(convert('yaml', 'xml', yml), xsd)).valid, true);
});

test('validation : XML refusé par le XSD, avec la raison', async () => {
  const xsd = convert('xml', 'xsd', XML);
  const { valid, errors } = await validate(XML.replace('1965', 'hier'), xsd);
  assert.equal(valid, false);
  assert.match(errors.join('\n'), /hier/);
});

test('XML mal formé : refusé avec ligne et colonne', () => {
  assert.throws(() => convert('xml', 'json', '<a>\n<b>x</a>'), /XML mal formé, ligne 2, colonne 5/);
});

test('JSON ou YAML cassé : message clair', () => {
  assert.throws(() => convert('json', 'xml', '{ "a": '), /^Error: JSON invalide/);
  assert.throws(() => convert('yaml', 'xml', 'a: [1, 2'), /^Error: YAML invalide/);
});

test('cas refusés : deux racines, texte vide, format inconnu', async () => {
  assert.throws(() => convert('json', 'xml', '{ "a": "1", "b": "2" }'), /une clé racine/);
  assert.throws(() => convert('xml', 'json', '  '), /vide/);
  assert.throws(() => convert('xml', 'pdf', XML), /Format de sortie inconnu/);
  await assert.rejects(validate(XML, ''), /XSD est vide/);
});
