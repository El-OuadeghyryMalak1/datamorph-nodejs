const $ = (id) => document.getElementById(id);

const EXAMPLE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<bibliotheque>
  <livre annee="1965">
    <titre>Dune</titre>
    <auteur>Frank Herbert</auteur>
    <prix devise="MAD">120.50</prix>
  </livre>
  <livre annee="1943">
    <titre>Le Petit Prince</titre>
    <auteur>Antoine de Saint-Exupéry</auteur>
    <prix devise="EUR">8</prix>
  </livre>
</bibliotheque>
`;

const from = () => document.querySelector('input[name=from]:checked').value;
const to = () => document.querySelector('input[name=to]:checked').value;
const choose = (name, value) => { document.querySelector(`input[name=${name}][value=${value}]`).checked = true; };

function showStatus(id, text, kind) {
  $(id).textContent = text;
  $(id).className = `status ${kind}`;
  $(id).hidden = !text;
}

function updateTags() {
  for (const [tagId, format] of [['from-tag', from()], ['to-tag', to()]]) {
    $(tagId).textContent = format.toUpperCase();
    $(tagId).dataset.format = format;
  }
}

async function postJson(url, body) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

/* ---------- conversion ---------- */

async function convert() {
  $('convert').disabled = true;
  try {
    const { result } = await postJson('/api/convert', { from: from(), to: to(), input: $('input').value });
    $('output').value = result;
    showStatus('convert-status', `${from().toUpperCase()} → ${to().toUpperCase()} : conversion réussie.`, 'ok');
  } catch (err) {
    $('output').value = '';
    showStatus('convert-status', err.message || 'Serveur injoignable : lance « npm run web ».', 'error');
  } finally {
    $('convert').disabled = false;
  }
}

// Inverser : le résultat devient l'entrée, et DE / VERS s'échangent.
function swap() {
  if (to() === 'xsd') {
    return showStatus('convert-status', "Un XSD ne se convertit pas : utilise-le plutôt dans la Validation, plus bas.", 'error');
  }
  const [oldFrom, oldTo] = [from(), to()];
  choose('from', oldTo);
  choose('to', oldFrom);
  if ($('output').value) {
    $('input').value = $('output').value;
    $('output').value = '';
  }
  updateTags();
  showStatus('convert-status', '', '');
}

// L'exemple est écrit en XML ; pour JSON ou YAML, on le fait convertir par le serveur.
async function loadExample() {
  try {
    $('input').value = from() === 'xml'
      ? EXAMPLE_XML
      : (await postJson('/api/convert', { from: 'xml', to: from(), input: EXAMPLE_XML })).result;
    convert();
  } catch (err) {
    showStatus('convert-status', err.message, 'error');
  }
}

function download() {
  if (!$('output').value) return showStatus('convert-status', "Rien à télécharger : convertis d'abord.", 'error');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([$('output').value], { type: 'text/plain;charset=utf-8' }));
  link.download = `resultat.${to()}`;
  link.click();
  URL.revokeObjectURL(link.href);
}

async function copy() {
  if (!$('output').value) return showStatus('convert-status', "Rien à copier : convertis d'abord.", 'error');
  await navigator.clipboard.writeText($('output').value);
  showStatus('convert-status', 'Résultat copié.', 'ok');
}

/* ---------- validation ---------- */

async function validate() {
  $('validate').disabled = true;
  try {
    const { valid, errors } = await postJson('/api/validate', { xml: $('xml').value, xsd: $('xsd').value });
    showStatus('validate-status', valid
      ? '✓ Le document respecte le schéma XSD.'
      : `✗ Le document ne respecte pas le schéma :\n- ${errors.join('\n- ')}`, valid ? 'ok' : 'error');
  } catch (err) {
    showStatus('validate-status', err.message || 'Serveur injoignable.', 'error');
  } finally {
    $('validate').disabled = false;
  }
}

function takeXml() {
  const xml = from() === 'xml' ? $('input').value : to() === 'xml' ? $('output').value : '';
  if (!xml.trim()) return showStatus('validate-status', "Il n'y a pas de XML dans la conversion ci-dessus.", 'error');
  $('xml').value = xml;
}

function takeXsd() {
  if (to() !== 'xsd' || !$('output').value) {
    return showStatus('validate-status', "Génère d'abord un XSD : choisis VERS XSD puis Convertir.", 'error');
  }
  $('xsd').value = $('output').value;
}

/* ---------- fichiers ---------- */

const FORMAT_OF_EXTENSION = { xml: 'xml', json: 'json', yaml: 'yaml', yml: 'yaml' };

async function loadFile(file, target) {
  if (!file) return;
  $(target).value = await file.text();
  const format = FORMAT_OF_EXTENSION[file.name.split('.').pop().toLowerCase()];
  if (target === 'input' && format) {
    choose('from', format);
    updateTags();
  }
}

// Un seul <input type=file> pour tous les boutons « Ouvrir » : data-open dit quelle zone remplir.
let openTarget = 'input';
document.querySelectorAll('[data-open]').forEach((button) => button.addEventListener('click', () => {
  openTarget = button.dataset.open;
  $('file').click();
}));
$('file').addEventListener('change', async () => {
  await loadFile($('file').files[0], openTarget);
  $('file').value = ''; // permet de rouvrir le même fichier
});

const inputPanel = $('input-panel');
inputPanel.addEventListener('dragover', (e) => { e.preventDefault(); inputPanel.classList.add('dragover'); });
inputPanel.addEventListener('dragleave', () => inputPanel.classList.remove('dragover'));
inputPanel.addEventListener('drop', (e) => {
  e.preventDefault();
  inputPanel.classList.remove('dragover');
  loadFile(e.dataTransfer.files[0], 'input');
});

/* ---------- événements ---------- */

document.querySelectorAll('input[name=from], input[name=to]').forEach((radio) => radio.addEventListener('change', () => {
  updateTags();
  if ($('input').value.trim()) convert();
}));
$('convert').addEventListener('click', convert);
$('swap').addEventListener('click', swap);
$('example').addEventListener('click', loadExample);
$('clear').addEventListener('click', () => {
  $('input').value = $('output').value = '';
  showStatus('convert-status', '', '');
  $('input').focus();
});
$('copy').addEventListener('click', copy);
$('download').addEventListener('click', download);
$('validate').addEventListener('click', validate);
$('take-xml').addEventListener('click', takeXml);
$('take-xsd').addEventListener('click', takeXsd);
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.key === 'Enter') convert();
});

updateTags();
