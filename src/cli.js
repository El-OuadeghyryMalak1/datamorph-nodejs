#!/usr/bin/env node
// Utilisation :
//   node src/cli.js <commande> <fichier-entrée> [--xsd <schema.xsd>] [--out <fichier-sortie>]
// Commandes : xml2json | json2xml | xml2yaml | yaml2xml | validate
const fs = require('fs');
const path = require('path');
const { xmlToJson, jsonToXml, xmlToYaml, yamlToXml } = require('./convert');
const { validate } = require('./validate');

const COMMANDS = {
  xml2json: { run: xmlToJson, ext: '.json' },
  json2xml: { run: jsonToXml, ext: '.xml' },
  xml2yaml: { run: xmlToYaml, ext: '.yaml' },
  yaml2xml: { run: yamlToXml, ext: '.xml' },
};

function usage() {
  console.log(`Utilisation :
  node src/cli.js <commande> <entrée> [--xsd <schema.xsd>] [--out <sortie>]

Commandes :
  xml2json   XML  -> JSON
  json2xml   JSON -> XML
  xml2yaml   XML  -> YAML
  yaml2xml   YAML -> XML
  validate   vérifie seulement qu'un XML respecte l'XSD (--xsd obligatoire)

--xsd est optionnel pour les conversions : s'il est donné, le XML est validé.
Sans --out, le résultat est affiché dans le terminal.`);
}

function option(args, name) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}

async function main() {
  const args = process.argv.slice(2);
  const [command, input] = args;
  const xsdPath = option(args, '--xsd');
  const outPath = option(args, '--out');

  if (!command || command === '--help' || !input || (command === 'validate' && !xsdPath)) {
    usage();
    process.exit(command ? 1 : 0);
  }

  const xsd = xsdPath ? fs.readFileSync(xsdPath, 'utf8') : '';
  const text = fs.readFileSync(input, 'utf8');

  if (command === 'validate') {
    const { valid, errors } = await validate(text, xsd, path.basename(input));
    console.log(valid ? `OK : ${input} est valide.` : `INVALIDE :\n  - ${errors.join('\n  - ')}`);
    process.exit(valid ? 0 : 1);
  }

  const cmd = COMMANDS[command];
  if (!cmd) {
    console.error(`Commande inconnue : ${command}\n`);
    usage();
    process.exit(1);
  }

  const result = await cmd.run(text, xsd);
  if (outPath) {
    fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
    fs.writeFileSync(outPath, result, 'utf8');
    console.log(`OK : ${outPath}`);
  } else {
    process.stdout.write(result);
  }
}

main().catch((err) => {
  console.error(`Erreur : ${err.message}`);
  process.exit(1);
});
