# xml-converter

Convertisseur **XML ↔ JSON** et **XML ↔ YAML** en Node.js, avec validation par un schéma **XSD** (optionnelle).
TP du module *Échange de données et interopérabilité* (Master WISD).

Le convertisseur est générique : il accepte **n'importe quel XML**. Si un XSD est fourni, le XML est validé ;
sinon il est seulement vérifié (bien formé) puis converti.

## Installation

```bash
npm install
```

Node.js 18 ou plus. Aucun outil externe (la validation XSD utilise `xmllint-wasm`, du libxml2 compilé en WebAssembly).

## Utilisation

```bash
node src/cli.js <commande> <entrée> [--xsd <schema.xsd>] [--out <sortie>]
```

| Commande   | Rôle                                   |
|------------|----------------------------------------|
| `xml2json` | XML → JSON                             |
| `json2xml` | JSON → XML                             |
| `xml2yaml` | XML → YAML                             |
| `yaml2xml` | YAML → XML                             |
| `validate` | vérifie qu'un XML respecte l'XSD (`--xsd` obligatoire) |

`--xsd` est optionnel pour les conversions. Sans `--out`, le résultat s'affiche dans le terminal.

```bash
npm test                                              # 11 tests (aller-retour, validation, cas d'erreur)
node src/cli.js xml2json livres.xml                   # sans XSD
node src/cli.js xml2json livres.xml --xsd livres.xsd  # avec validation XSD
```

## Interface web (optionnelle)

```bash
npm run web
```

Puis ouvrir <http://localhost:3000>. Thème sombre, sans dépendance côté navigateur.

- **4 conversions** au choix (XML → JSON, JSON → XML, XML → YAML, YAML → XML).
- **Conversion auto** : le résultat se met à jour pendant la saisie.
- **Importer** un fichier (bouton ou glisser-déposer) : la conversion adaptée est choisie d'après l'extension.
- **Copier** et **Télécharger** le résultat (le fichier garde le nom d'origine et prend la bonne extension).
- **⇄ Inverser** : le résultat devient l'entrée, dans le sens inverse (pratique pour tester l'aller-retour).
- **Schéma XSD (optionnel)** : à coller ou importer (bouton en haut à droite). Vide : conversion sans validation.
- Raccourcis : `Ctrl + Entrée` convertit, `Échap` ferme le panneau XSD.
- Les erreurs s'affichent sous les panneaux : XML mal formé (ligne, colonne), XML refusé par l'XSD, JSON/YAML invalide.

## Comment ça marche

```
XML  ──(1) validation XSD──▶ (2) parser XML ──▶ arbre d'objets ──▶ JSON / YAML
JSON / YAML ──▶ arbre d'objets ──▶ (3) construction XML ──(4) validation XSD──▶ XML
```

1. **Validation de l'entrée** (si un XSD est fourni) : un XML qui ne respecte pas l'XSD est refusé, avec la ligne et la raison. Sans XSD, on vérifie seulement que le XML est bien formé.
2. **Parser XML** (`fast-xml-parser`) : le document devient un arbre d'objets JavaScript.
3. **Reconstruction** : l'arbre redevient un document XML.
4. **Validation de la sortie** (si un XSD est fourni) : l'XML reconstruit à partir d'un JSON/YAML est aussi vérifié.

### Conventions (JSON et YAML n'ont pas d'attributs)

| En XML                                   | En JSON / YAML                               |
|------------------------------------------|----------------------------------------------|
| attribut `date="..."`                    | clé `"@date"`                                |
| texte d'un élément qui a des attributs   | clé `"#text"`                                |
| élément répétable                        | tableau `[ ... ]`                            |

### Rôle de l'XSD dans la conversion

Un élément déclaré avec `maxOccurs="unbounded"` (ou > 1) est **toujours un tableau**, même s'il n'y en a qu'un seul dans le document.
Sans XSD, une bibliothèque avec un seul `<livre>` donnerait un objet au lieu d'un tableau : le JSON changerait de forme selon les données.

Exemple :

```json
{
  "bibliotheque": {
    "livre": [
      {
        "@annee": "1965",
        "titre": "Dune",
        "prix": { "@devise": "MAD", "#text": "120.50" }
      }
    ]
  }
}
```

## Structure du projet

```
src/xsd.js        lit l'XSD : quels éléments se répètent
src/xml.js        parser XML <-> arbre d'objets
src/validate.js   validation XSD (xmllint-wasm)
src/convert.js    les 4 conversions
src/cli.js        ligne de commande
src/server.js     serveur de l'interface web (module http, sans dépendance)
public/           page web (index.html, app.js, style.css)
test/             tests node:test
```

## Limites connues

- Les valeurs restent du **texte** en JSON/YAML (`"8.5"`, pas `8.5`) : c'est sans perte, et l'XSD fait foi pour les types.
- Les éléments répétables sont repérés **par leur nom** dans l'XSD ; sans XSD, un élément présent une seule fois devient un objet, pas un tableau.
- Le XML reconstruit suit l'ordre des clés du JSON/YAML : dans un fichier modifié à la main, cet ordre doit respecter la `sequence` de l'XSD, sinon la validation refuse le résultat.
- Pas de support des espaces de noms XML complexes, ni du contenu mixte (texte + éléments mélangés).
