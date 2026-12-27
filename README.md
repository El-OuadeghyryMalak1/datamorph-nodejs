# xml-converter

Application web en **Node.js** pour convertir des données entre **XML, JSON et YAML**,
**générer un schéma XSD** à partir d'un document, et **valider** un XML avec son XSD.

TP du module *Échange de données et interopérabilité* (Master WISD, FSDM Fès).

## Lancer le projet

Prérequis : Node.js 18 ou plus.

```bash
npm install
npm run web      # interface : http://localhost:3000
npm test         # tests automatiques
```

## Ce que fait l'application

**Conversion** : on choisit un format **DE** (XML, JSON, YAML) et un format **VERS** (XML, JSON, YAML, XSD).

**Validation XSD** : on colle un document XML et un schéma XSD, puis on clique sur **Valider**.
Les boutons « Reprendre » récupèrent le XML et le XSD de la partie Conversion.

## Comment ça marche

```
texte (XML | JSON | YAML) ──lecture──▶ arbre d'objets JavaScript ──écriture──▶ texte (XML | JSON | YAML | XSD)
```

JSON et YAML n'ont pas d'attributs. On utilise donc ces règles :

| En XML                                  | En JSON / YAML     |
|-----------------------------------------|--------------------|
| attribut `annee="1965"`                 | clé `"@annee"`     |
| texte d'un élément qui a des attributs  | clé `"#text"`      |
| élément répété                          | tableau `[ ... ]`  |

**Génération du XSD** : pour chaque élément, l'application regarde tous ses exemples dans le document :
- un élément répété devient `maxOccurs="unbounded"`, un élément parfois absent `minOccurs="0"` ;
- un attribut toujours présent devient `use="required"` ;
- le type est deviné d'après les valeurs : `xs:integer`, `xs:decimal`, `xs:boolean`, `xs:date`, `xs:dateTime`, sinon `xs:string`.

**Validation** : `xmllint-wasm` (libxml2 compilé en WebAssembly). Rien à installer, et aucun accès aux fichiers du serveur.

## API

| Requête                | Corps (JSON)                   | Réponse                                  |
|------------------------|--------------------------------|------------------------------------------|
| `POST /api/convert`    | `{ "from", "to", "input" }`    | `{ "result" }` ou `400 { "error" }`      |
| `POST /api/validate`   | `{ "xml", "xsd" }`             | `{ "valid", "errors" }` ou `400 { "error" }` |

## Ligne de commande

```bash
node src/cli.js xml json livres.xml                 # affiche le JSON
node src/cli.js xml xsd livres.xml --out livres.xsd # génère le XSD dans un fichier
node src/cli.js validate livres.xml livres.xsd      # valide
```

## Structure du projet

```
src/xml.js        XML ⇄ arbre d'objets (règles @ et #text), vérifie que le XML est bien formé
src/xsd.js        génère un XSD à partir d'un arbre
src/convert.js    conversion DE → VERS
src/validate.js   validation XML + XSD
src/server.js     serveur web (module http de Node, sans framework)
src/cli.js        ligne de commande
public/           interface web (index.html, style.css, app.js)
test/             tests (node:test)
```

## Limites connues

- Les valeurs restent du **texte** en JSON/YAML (`"1965"`, pas `1965`).
- Le XSD généré est **deviné** à partir d'un seul document : il faut parfois l'ajuster à la main
  (par exemple, une liste fermée de valeurs devient `xs:string`).
- L'ordre des enfants de noms différents mélangés (`a, b, a`) n'est pas conservé, et le contenu mixte
  (texte + éléments mélangés, comme en XHTML) n'est pas géré.
