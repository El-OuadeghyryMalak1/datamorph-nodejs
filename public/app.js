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

/* ---------- éditeurs : numéros de ligne + barre d'état ---------- */

function refreshGutter(textarea) {
  const gutter = textarea.previousElementSibling;
  const lines = textarea.value.split('\n').length;
  gutter.textContent = Array.from({ length: lines }, (_, i) => i + 1).join('\n');
  gutter.scrollTop = textarea.scrollTop;
}

function refreshStats() {
  const describe = (text, format) => {
    if (!text) return '';
    const kb = (new Blob([text]).size / 1024).toFixed(1);
    return `${format.toUpperCase()} · ${text.split('\n').length} lignes · ${kb} Ko`;
  };
  const left = describe($('input').value, from());
  const right = describe($('output').value, to());
  $('stats').textContent = right ? `${left}  →  ${right}` : left;
}

// Toute écriture dans une zone passe par ici, pour garder numéros et stats à jour.
function setText(id, text) {
  $(id).value = text;
  refreshGutter($(id));
  refreshStats();
  refreshGoValidate();
}

// Le bouton « Valider avec ce XSD » n'apparaît que lorsqu'un XSD vient d'être généré.
function refreshGoValidate() {
  $('go-validate').hidden = !(to() === 'xsd' && $('output').value);
}

document.querySelectorAll('textarea').forEach((textarea) => {
  textarea.addEventListener('input', () => { refreshGutter(textarea); refreshStats(); });
  textarea.addEventListener('scroll', () => { textarea.previousElementSibling.scrollTop = textarea.scrollTop; });
  refreshGutter(textarea);
});

function updateTags() {
  for (const [tagId, name, format] of [['from-tag', 'entree', from()], ['to-tag', 'resultat', to()]]) {
    $(tagId).textContent = `${name}.${format}`;
    $(tagId).dataset.format = format;
  }
  refreshStats();
  refreshGoValidate();
}

function setStatus(text, kind = '') {
  $('convert-status').textContent = text || 'Prêt.';
  $('convert-status').className = kind;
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

/* ---------- onglets ---------- */

function openTab(name) {
  for (const tab of ['convert', 'validate']) {
    $(`tab-${tab}`).setAttribute('aria-selected', tab === name);
    $(`panel-${tab}`).hidden = tab !== name;
  }
}
$('tab-convert').addEventListener('click', () => openTab('convert'));
$('tab-validate').addEventListener('click', () => openTab('validate'));

/* ---------- conversion ---------- */

async function convert() {
  $('convert').disabled = true;
  try {
    const { result } = await postJson('api/convert', { from: from(), to: to(), input: $('input').value });
    setText('output', result);
    setStatus(`${from().toUpperCase()} → ${to().toUpperCase()} : ${to() === 'xsd' ? 'schéma généré.' : 'conversion réussie.'}`, 'ok');
  } catch (err) {
    setText('output', '');
    setStatus(err.message || 'Serveur injoignable.', 'error');
  } finally {
    $('convert').disabled = false;
  }
}

// Inverser : le résultat devient la source, et source / cible s'échangent.
function swap() {
  if (to() === 'xsd') return setStatus("Un XSD ne se convertit pas : utilisez-le dans l'onglet « Valider avec un XSD ».", 'error');
  const [oldFrom, oldTo] = [from(), to()];
  choose('from', oldTo);
  choose('to', oldFrom);
  if ($('output').value) {
    setText('input', $('output').value);
    setText('output', '');
  }
  updateTags();
  setStatus();
}

// L'exemple est écrit en XML ; pour JSON ou YAML, on le fait convertir par le serveur.
async function loadExample() {
  try {
    setText('input', from() === 'xml'
      ? EXAMPLE_XML
      : (await postJson('api/convert', { from: 'xml', to: from(), input: EXAMPLE_XML })).result);
    convert();
  } catch (err) {
    setStatus(err.message, 'error');
  }
}

function download() {
  if (!$('output').value) return setStatus("Rien à télécharger : convertissez d'abord.", 'error');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([$('output').value], { type: 'text/plain;charset=utf-8' }));
  link.download = `resultat.${to()}`;
  link.click();
  URL.revokeObjectURL(link.href);
}

async function copy() {
  if (!$('output').value) return setStatus("Rien à copier : convertissez d'abord.", 'error');
  await navigator.clipboard.writeText($('output').value);
  setStatus('Résultat copié.', 'ok');
}

/* ---------- validation ---------- */

function showVerdict(kind, title, errors = []) {
  const box = $('validate-status');
  box.className = kind;
  box.textContent = title;
  if (!errors.length) return;
  const list = document.createElement('ul');
  for (const error of errors) {
    const line = Number(/^Ligne (\d+)/.exec(error)?.[1]);
    const button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = line ? `<b>Ligne ${line}</b>` : '';
    button.append(line ? error.replace(/^Ligne \d+/, '') : error);
    if (line) button.addEventListener('click', () => selectLine($('xml'), line));
    list.append(Object.assign(document.createElement('li'), { title: 'Aller à cette ligne' }));
    list.lastChild.append(button);
  }
  box.append(list);
}

// Un clic sur une erreur sélectionne la ligne fautive dans le document.
function selectLine(textarea, line) {
  const lines = textarea.value.split('\n');
  const start = lines.slice(0, line - 1).reduce((sum, l) => sum + l.length + 1, 0);
  textarea.focus();
  textarea.setSelectionRange(start, start + (lines[line - 1] || '').length);
  textarea.scrollTop = (line - 3) * parseFloat(getComputedStyle(textarea).lineHeight);
}

async function validate() {
  $('validate').disabled = true;
  try {
    const { valid, errors } = await postJson('api/validate', { xml: $('xml').value, xsd: $('xsd').value });
    if (valid) showVerdict('ok', '✓ Le document respecte le schéma XSD.');
    else showVerdict('error', `✗ ${errors.length} erreur(s). Cliquez sur une erreur pour voir la ligne :`, errors);
  } catch (err) {
    showVerdict('error', err.message || 'Serveur injoignable.');
  } finally {
    $('validate').disabled = false;
  }
}

function takeXml() {
  const xml = from() === 'xml' ? $('input').value : to() === 'xml' ? $('output').value : '';
  if (!xml.trim()) return showVerdict('error', "Il n'y a pas de XML dans l'onglet Convertir.");
  setText('xml', xml);
}

// Raccourci : emporte le XSD généré et le document (converti en XML si besoin) dans l'onglet Valider.
async function goValidate() {
  try {
    setText('xml', from() === 'xml'
      ? $('input').value
      : (await postJson('api/convert', { from: from(), to: 'xml', input: $('input').value })).result);
    setText('xsd', $('output').value);
    openTab('validate');
    validate();
  } catch (err) {
    setStatus(err.message, 'error');
  }
}

function takeXsd() {
  if (to() !== 'xsd' || !$('output').value) {
    return showVerdict('error', "Générez d'abord un XSD : onglet Convertir, cible XSD, puis Convertir.");
  }
  setText('xsd', $('output').value);
}

/* ---------- fichiers ---------- */

const FORMAT_OF_EXTENSION = { xml: 'xml', json: 'json', yaml: 'yaml', yml: 'yaml' };

async function loadFile(file, target) {
  if (!file) return;
  const format = FORMAT_OF_EXTENSION[file.name.split('.').pop().toLowerCase()];
  if (target === 'input' && format) choose('from', format);
  setText(target, await file.text());
  updateTags();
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
  setText('input', '');
  setText('output', '');
  setStatus();
  $('input').focus();
});
$('copy').addEventListener('click', copy);
$('download').addEventListener('click', download);
$('validate').addEventListener('click', validate);
$('take-xml').addEventListener('click', takeXml);
$('take-xsd').addEventListener('click', takeXsd);
$('go-validate').addEventListener('click', goValidate);
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.key === 'Enter') ($('panel-validate').hidden ? convert : validate)();
});

updateTags();
