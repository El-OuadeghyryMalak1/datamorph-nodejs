const test = require('node:test');
const assert = require('node:assert/strict');

const { xmlToJson, jsonToXml, xmlToYaml, yamlToXml } = require('../src/convert');
const { xmlToObject } = require('../src/xml');
const { repeatableElements } = require('../src/xsd');

const XSD = `<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema">
  <xs:element name="bibliotheque">
    <xs:complexType>
      <xs:sequence>
        <xs:element name="livre" maxOccurs="unbounded">
          <xs:complexType>
            <xs:sequence>
              <xs:element name="titre" type="xs:string"/>
              <xs:element name="prix">
                <xs:complexType>
                  <xs:simpleContent>
                    <xs:extension base="xs:decimal">
                      <xs:attribute name="devise" type="xs:string" use="required"/>
                    </xs:extension>
                  </xs:simpleContent>
                </xs:complexType>
              </xs:element>
            </xs:sequence>
            <xs:attribute name="annee" type="xs:gYear" use="required"/>
          </xs:complexType>
        </xs:element>
      </xs:sequence>
    </xs:complexType>
  </xs:element>
</xs:schema>`;

const XML = `<bibliotheque>
  <livre annee="1965"><titre>Dune</titre><prix devise="MAD">120.50</prix></livre>
  <livre annee="1943"><titre>Le Petit Prince</titre><prix devise="EUR">8</prix></livre>
</bibliotheque>`;

const sameDocument = (a, b) => assert.deepEqual(xmlToObject(a), xmlToObject(b));

test("l'XSD indique que <livre> est répétable", () => {
  assert.deepEqual([...repeatableElements(XSD)], ['livre']);
});

test('XML -> JSON : attributs en @, texte en #text, livres en tableau', async () => {
  const livres = JSON.parse(await xmlToJson(XML, XSD)).bibliotheque.livre;
  assert.equal(livres.length, 2);
  assert.equal(livres[0]['@annee'], '1965');
  assert.deepEqual(livres[0].prix, { '@devise': 'MAD', '#text': '120.50' });
});

test('aller-retour XML -> JSON -> XML : même document', async () => {
  sameDocument(XML, await jsonToXml(await xmlToJson(XML, XSD), XSD));
});

test('aller-retour XML -> YAML -> XML : même document', async () => {
  sameDocument(XML, await yamlToXml(await xmlToYaml(XML, XSD), XSD));
});

test("un seul livre reste un tableau (grâce à maxOccurs de l'XSD)", async () => {
  const one = XML.replace(/\n  <livre annee="1943">.*<\/livre>/, '');
  assert.ok(Array.isArray(JSON.parse(await xmlToJson(one, XSD)).bibliotheque.livre));
});

test("l'XSD est optionnel : n'importe quel XML est converti", async () => {
  const json = JSON.parse(await xmlToJson('<catalogue><produit>Stylo</produit></catalogue>'));
  assert.deepEqual(json, { catalogue: { produit: 'Stylo' } });
});

test('XML invalide pour l\'XSD (année "hier") : refusé avec un message', async () => {
  await assert.rejects(xmlToJson(XML.replace('1965', 'hier'), XSD), /XML invalide.*hier/s);
});

test('JSON qui donnerait un XML invalide (attribut obligatoire manquant) : refusé', async () => {
  const json = JSON.parse(await xmlToJson(XML, XSD));
  delete json.bibliotheque.livre[0]['@annee'];
  await assert.rejects(jsonToXml(JSON.stringify(json), XSD), /XML invalide.*annee/s);
});

test('sans XSD, un XML mal formé est refusé avec ligne et colonne', async () => {
  await assert.rejects(xmlToJson('<a>\n<b>x</a>'), /XML mal formé, ligne 2, colonne 5/);
});

test('JSON ou YAML cassé : message clair', async () => {
  await assert.rejects(jsonToXml('{ "a": '), /^Error: JSON invalide/);
  await assert.rejects(yamlToXml('a: [1, 2'), /^Error: YAML invalide/);
});

test('JSON avec deux racines : refusé', async () => {
  await assert.rejects(jsonToXml('{ "a": "1", "b": "2" }'), /une clé racine/);
});
