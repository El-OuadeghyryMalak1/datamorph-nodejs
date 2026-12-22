const $ = (id) => document.getElementById(id);

const MODES = {
  xml2json: { from: 'XML',  to: 'JSON', outExt: '.json', reverse: 'json2xml' },
  json2xml: { from: 'JSON', to: 'XML',  outExt: '.xml',  reverse: 'xml2json' },
  xml2yaml: { from: 'XML',  to: 'YAML', outExt: '.yaml', reverse: 'yaml2xml' },
  yaml2xml: { from: 'YAML', to: 'XML',  outExt: '.xml',  reverse: 'xml2yaml' },
};
// Extension du fichier importé -> conversion à choisir si elle ne correspond pas
const MODE_FOR_EXT = { xml: 'xml2json', json: 'json2xml', yaml: 'yaml2xml', yml: 'yaml2xml' };

let mode = 'xml2json';
let defaultXsd = '';
let baseName = 'resultat';
let requestId = 0;
let timer = null;

/* ---------- affichage ---------- */

function setStatus(kind, text, details) {
  $('status').dataset.kind = kind;
  $('statusText').textContent = text;
  $('details').hidden = !details;
  $('details').textContent = details || '';
}

function countText(value) {
  const lines = value === '' ? 0 : value.split('\n').length;
  const chars = value.length;
  return `${lines} ligne${lines > 1 ? 's' : ''} · ${chars} caractère${chars > 1 ? 's' : ''}`;
}

function refreshCounts() {
  $('inCount').textContent = countText($('input').value);
  $('outCount').textContent = countText($('output').value);
  const hasOutput = $('output').value !== '';
  $('copy').disabled = !hasOutput;
  $('download').disabled = !hasOutput;
  $('swap').disabled = !hasOutput;
}

function setMode(next) {
  mode = next;
  document.querySelectorAll('.seg').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === next)));
  $('inTag').textContent = MODES[next].from;
  $('outTag').textContent = MODES[next].to;
}

/* ---------- conversion ---------- */

async function convert() {
  clearTimeout(timer);
  const text = $('input').value;
  if (!text.trim()) {
    $('output').value = '';
    refreshCounts();
    return setStatus('idle', 'Entrée vide : colle un texte ou charge un exemple.');
  }
  const myRequest = ++requestId;
  setStatus('busy', 'Conversion en cours…');
  try {
    const response = await fetch('/api/convert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode, text, xsd: $('xsd').value }),
    });
    const data = await response.json();
    if (myRequest !== requestId) return; // une conversion plus récente est partie entre-temps
    if (data.ok) {
      $('output').value = data.result;
      setStatus('ok', `${MODES[mode].from} → ${MODES[mode].to} réussi. Le XML respecte le schéma XSD.`);
    } else {
      $('output').value = '';
      const [first, ...rest] = data.error.split('\n');
      setStatus('error', first.replace(/[:\s]+$/, ''), rest.join('\n').trim() || null);
    }
  } catch (err) {
    if (myRequest !== requestId) return;
    $('output').value = '';
    setStatus('error', 'Serveur injoignable. Lance « npm run web » puis recharge la page.');
  }
  refreshCounts();
}

function scheduleAuto() {
  if (!$('auto').checked) return;
  clearTimeout(timer);
  timer = setTimeout(convert, 450);
}

/* ---------- fichiers ---------- */

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file, 'UTF-8');
  });
}

async function loadInputFile(file) {
  if (!file) return;
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const wanted = MODE_FOR_EXT[ext];
  if (wanted && MODES[mode].from !== MODES[wanted].from) setMode(wanted);
  $('input').value = await readFile(file);
  baseName = file.name.replace(/\.[^.]+$/, '') || 'resultat';
  $('output').value = '';
  refreshCounts();
  if ($('auto').checked) convert();
  else setStatus('idle', `« ${file.name} » chargé. Clique sur « Convertir ».`);
}

function downloadResult() {
  const blob = new Blob([$('output').value], { type: 'text/plain;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = baseName + MODES[mode].outExt;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

async function copyResult() {
  const value = $('output').value;
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    $('output').select();
    document.execCommand('copy');
    getSelection().removeAllRanges();
  }
  const button = $('copy');
  button.textContent = 'Copié';
  setTimeout(() => { button.textContent = 'Copier'; }, 1400);
}

async function loadSample() {
  const response = await fetch(`/api/sample?mode=${mode}`);
  const data = await response.json();
  defaultXsd = data.xsd;
  $('xsd').value = data.xsd;
  $('input').value = data.input;
  $('output').value = '';
  baseName = 'journal';
  refreshCounts();
  setStatus('idle', 'Exemple chargé : clique sur « Convertir ».');
}

/* ---------- événements ---------- */

document.querySelectorAll('.seg').forEach((button) => {
  button.addEventListener('click', () => {
    if (button.dataset.mode === mode) return;
    setMode(button.dataset.mode);
    $('output').value = '';
    refreshCounts();
    if ($('input').value.trim() && $('auto').checked) convert();
    else setStatus('idle', 'Conversion changée : charge un exemple ou colle ton texte.');
  });
});

$('convert').addEventListener('click', convert);
$('sample').addEventListener('click', async () => { await loadSample(); if ($('auto').checked) convert(); });
$('auto').addEventListener('change', () => { if ($('auto').checked && $('input').value.trim()) convert(); });

$('input').addEventListener('input', () => { refreshCounts(); scheduleAuto(); });
$('xsd').addEventListener('input', scheduleAuto);

$('clear').addEventListener('click', () => {
  $('input').value = '';
  $('output').value = '';
  refreshCounts();
  setStatus('idle', 'Prêt.');
  $('input').focus();
});

$('swap').addEventListener('click', () => {
  if ($('swap').disabled) return;
  $('input').value = $('output').value;
  $('output').value = '';
  setMode(MODES[mode].reverse);
  refreshCounts();
  if ($('auto').checked) convert();
  else setStatus('idle', 'Entrée remplacée : clique sur « Convertir » pour revenir au format de départ.');
});

$('copy').addEventListener('click', copyResult);
$('download').addEventListener('click', downloadResult);

$('import').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async (e) => { await loadInputFile(e.target.files[0]); e.target.value = ''; });

// glisser-déposer sur le panneau d'entrée
const paneIn = $('paneIn');
['dragenter', 'dragover'].forEach((type) => paneIn.addEventListener(type, (e) => { e.preventDefault(); paneIn.classList.add('dragover'); }));
['dragleave', 'drop'].forEach((type) => paneIn.addEventListener(type, () => paneIn.classList.remove('dragover')));
paneIn.addEventListener('drop', (e) => { e.preventDefault(); loadInputFile(e.dataTransfer.files[0]); });

// tiroir XSD
function toggleXsd(open) {
  $('xsdPanel').hidden = !open;
  $('xsdToggle').setAttribute('aria-expanded', String(open));
  if (open) $('xsdPanel').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
$('xsdToggle').addEventListener('click', () => toggleXsd($('xsdPanel').hidden));
$('xsdClose').addEventListener('click', () => toggleXsd(false));
$('xsdReset').addEventListener('click', () => { $('xsd').value = defaultXsd; setStatus('idle', 'Schéma XSD réinitialisé.'); scheduleAuto(); });
$('xsdImport').addEventListener('click', () => $('xsdFile').click());
$('xsdFile').addEventListener('change', async (e) => {
  if (e.target.files[0]) {
    $('xsd').value = await readFile(e.target.files[0]);
    setStatus('idle', `Schéma « ${e.target.files[0].name} » chargé.`);
    scheduleAuto();
  }
  e.target.value = '';
});

// raccourcis clavier
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); convert(); }
  if (e.key === 'Escape' && !$('xsdPanel').hidden) toggleXsd(false);
});

/* ---------- démarrage ---------- */

setMode(mode);
refreshCounts();
loadSample().then(convert);
