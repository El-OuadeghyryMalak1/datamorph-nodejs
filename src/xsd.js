// Génère un schéma XSD à partir d'un arbre (venu d'un XML, d'un JSON ou d'un YAML).
// L'XSD est « deviné » : noms des éléments, attributs (@), texte (#text), éléments répétés,
// et un type simple par valeur (nombre, booléen, date, sinon texte).

const TYPES = [
  ['xs:boolean', /^(true|false)$/],
  ['xs:integer', /^-?\d+$/],
  ['xs:decimal', /^-?\d+(\.\d+)?$/],
  ['xs:date', /^\d{4}-\d{2}-\d{2}$/],
  ['xs:dateTime', /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?/],
];

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Le type le plus précis qui convient à TOUTES les valeurs vues (sinon xs:string).
function simpleType(values) {
  const texts = values.map((v) => (v === null || v === undefined ? '' : String(v)));
  const found = TYPES.find(([, pattern]) => texts.every((t) => pattern.test(t)));
  return found ? found[0] : 'xs:string';
}

// Une même balise peut apparaître plusieurs fois : on regarde tous ses exemples (samples).
function element(name, samples, pad, { optional = false, repeated = false } = {}) {
  const occurs = (optional ? ' minOccurs="0"' : '') + (repeated ? ' maxOccurs="unbounded"' : '');
  const open = `${pad}<xs:element name="${name}"${occurs}`;

  if (!samples.some(isObject)) {
    return `${open} type="${simpleType(samples)}"/>`;
  }

  // <prix>8</prix> à côté de <prix devise="EUR">8</prix> : le premier devient { "#text": "8" }
  const objects = samples.map((s) => (isObject(s) ? s : { '#text': s }));
  const keys = [...new Set(objects.flatMap(Object.keys))];
  const inAll = (key) => objects.every((o) => key in o);

  const attributes = keys
    .filter((k) => k.startsWith('@') && !k.startsWith('@xmlns'))
    .map((k) => `${pad}    <xs:attribute name="${k.slice(1)}" type="${simpleType(objects.map((o) => o[k]))}"`
      + `${inAll(k) ? ' use="required"' : ''}/>`);
  const hasText = keys.includes('#text');
  const children = keys.filter((k) => !k.startsWith('@') && k !== '#text');

  if (children.length === 0 && hasText) {
    const base = simpleType(objects.map((o) => o['#text'] ?? ''));
    return [
      `${open}>`,
      `${pad}  <xs:complexType>`,
      `${pad}    <xs:simpleContent>`,
      `${pad}      <xs:extension base="${base}">`,
      ...attributes.map((a) => `    ${a}`),
      `${pad}      </xs:extension>`,
      `${pad}    </xs:simpleContent>`,
      `${pad}  </xs:complexType>`,
      `${pad}</xs:element>`,
    ].join('\n');
  }

  const sequence = children.map((key) => {
    const values = objects.filter((o) => key in o).map((o) => o[key]);
    const childSamples = values.flat();
    return element(key, childSamples, `${pad}      `, {
      optional: !inAll(key),
      repeated: values.some(Array.isArray),
    });
  });

  return [
    `${open}>`,
    `${pad}  <xs:complexType${hasText ? ' mixed="true"' : ''}>`,
    ...(sequence.length ? [`${pad}    <xs:sequence>`, ...sequence, `${pad}    </xs:sequence>`] : []),
    ...attributes,
    `${pad}  </xs:complexType>`,
    `${pad}</xs:element>`,
  ].join('\n');
}

function generateXsd(tree) {
  const [root] = Object.keys(tree);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema">',
    element(root, [tree[root]], '  '),
    '</xs:schema>',
    '',
  ].join('\n');
}

module.exports = { generateXsd };
