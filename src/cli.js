#!/usr/bin/env node
// Ligne de commande :
//   node src/cli.js <de> <vers> <fichier> [--out <sortie>]   de : xml|json|yaml   vers : xml|json|yaml|xsd
//   node src/cli.js validate <document.xml> <schema.xsd>
const fs = require('fs');
const path = require('path');
const { convert } = require('./convert');
const { validate } = require('./validate');

const USAGE = `Utilisation :
  node src/cli.js <de> <vers> <fichier> [--out <sortie>]
      de   : xml | json | yaml
      vers : xml | json | yaml | xsd
  node src/cli.js validate <document.xml> <schema.xsd>

Exemples :
  node src/cli.js xml json livres.xml
  node src/cli.js xml xsd livres.xml --out livres.xsd
  node src/cli.js validate livres.xml livres.xsd`;

const read = (file) => fs.readFileSync(file, 'utf8');

async function main() {
  const args = process.argv.slice(2);
  const outIndex = args.indexOf('--out');
  const outPath = outIndex >= 0 ? args.splice(outIndex, 2)[1] : undefined;

  if (args[0] === 'validate' && args.length === 3) {
    const { valid, errors } = await validate(read(args[1]), read(args[2]));
    console.log(valid ? `OK : ${args[1]} respecte le schéma.` : `INVALIDE :\n  - ${errors.join('\n  - ')}`);
    return process.exit(valid ? 0 : 1);
  }
  if (args.length !== 3) {
    console.log(USAGE);
    return process.exit(args.length ? 1 : 0);
  }

  const [from, to, file] = args;
  const result = convert(from, to, read(file));
  if (!outPath) return process.stdout.write(result);
  fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
  fs.writeFileSync(outPath, result, 'utf8');
  console.log(`OK : ${outPath}`);
}

main().catch((err) => {
  console.error(`Erreur : ${err.message}`);
  process.exit(1);
});
