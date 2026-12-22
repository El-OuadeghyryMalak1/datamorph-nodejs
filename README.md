# xml-converter

Convertisseur **XML ↔ JSON** et **XML ↔ YAML** en Node.js, validé par un schéma **XSD**.
TP du module *Échange de données et interopérabilité* (Master WISD).

L'exemple fourni utilise le langage **ETML** (journal de séances d'entraînement) : `samples/etml.xsd`.
Le convertisseur est générique : n'importe quel couple (document XML, XSD) fonctionne.

## Installation

```bash
npm install
```

Node.js 18 ou plus. Aucun outil externe (la validation XSD utilise `xmllint-wasm`, du libxml2 compilé en WebAssembly).

## Utilisation

```bash
node src/cli.js <commande> <entrée> --xsd <schema.xsd> [--out <sortie>]
```

| Commande   | Rôle                                   |
|------------|----------------------------------------|
| `xml2json` | XML → JSON                             |
| `json2xml` | JSON → XML                             |
| `xml2yaml` | XML → YAML                             |
| `yaml2xml` | YAML → XML                             |
| `validate` | vérifie qu'un XML respecte l'XSD       |

Sans `--out`, le résultat s'affiche dans le terminal.

```bash
npm run demo          # fait les 4 conversions sur samples/ et écrit dans output/
npm test              # 7 tests (aller-retour, validation, cas d'erreur)
node src/cli.js xml2json samples/journal.xml --xsd samples/etml.xsd
node src/cli.js xml2json samples/journal-invalide.xml --xsd samples/etml.xsd   # erreur XSD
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
- **Schéma XSD** modifiable, importable ou réinitialisable (bouton en haut à droite). Toute modification relance la validation.
- Raccourcis : `Ctrl + Entrée` convertit, `Échap` ferme le panneau XSD.
- Les erreurs de validation s'affichent sous les panneaux, avec la raison donnée par l'XSD.

## Comment ça marche

```
XML  ──(1) validation XSD──▶ (2) parser XML ──▶ arbre d'objets ──▶ JSON / YAML
JSON / YAML ──▶ arbre d'objets ──▶ (3) construction XML ──(4) validation XSD──▶ XML
```

1. **Validation de l'entrée** : un XML qui ne respecte pas l'XSD est refusé, avec la ligne et la raison.
2. **Parser XML** (`fast-xml-parser`) : le document devient un arbre d'objets JavaScript.
3. **Reconstruction** : l'arbre redevient un document XML.
4. **Validation de la sortie** : l'XML reconstruit à partir d'un JSON/YAML modifié à la main est aussi vérifié.

### Conventions (JSON et YAML n'ont pas d'attributs)

| En XML                                   | En JSON / YAML                               |
|------------------------------------------|----------------------------------------------|
| attribut `date="..."`                    | clé `"@date"`                                |
| texte d'un élément qui a des attributs   | clé `"#text"`                                |
| élément répétable                        | tableau `[ ... ]`                            |

### Rôle de l'XSD dans la conversion

Un élément déclaré avec `maxOccurs="unbounded"` (ou > 1) est **toujours un tableau**, même s'il n'y en a qu'un seul dans le document.
Sans cela, un journal avec une seule `<seance>` donnerait un objet au lieu d'un tableau, et le JSON changerait de forme selon les données.

Exemple (extrait de `output/journal.json`) :

```json
{
  "journalseance": {
    "seance": [
      {
        "@date": "2026-12-10T07:30:00",
        "@type": "course",
        "@rythmeCard": "152",
        "duree": "PT45M",
        "distance": { "@unite": "km", "#text": "8.5" },
        "lieu": "Parc Hassan II, Fès"
      }
    ]
  }
}
```

## Structure du projet

```
src/xsd.js        lit l'XSD : quels éléments se répètent
src/xml.js        parser XML <-> arbre d'objets
src/validate.js   validation XSD
src/convert.js    les 4 conversions
src/cli.js        ligne de commande
src/server.js     serveur de l'interface web (module http, sans dépendance)
public/           page web (index.html, app.js, style.css)
samples/          etml.xsd, journal.xml, journal-invalide.xml
test/             tests node:test
```

## Limites connues

- Les valeurs restent du **texte** en JSON/YAML (`"8.5"`, pas `8.5`) : c'est sans perte, et l'XSD fait foi pour les types.
- Les éléments répétables sont repérés **par leur nom** dans l'XSD.
- Le XML reconstruit suit l'ordre des clés du JSON/YAML : dans un fichier modifié à la main, cet ordre doit respecter la `sequence` de l'XSD, sinon la validation refuse le résultat.
- Pas de support des espaces de noms XML complexes, ni du contenu mixte (texte + éléments mélangés).
