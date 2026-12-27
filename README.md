<p align="center">
  <img src="docs/banner.svg" alt="DataMorph: XML, JSON, YAML and XSD" width="100%">
</p>

<p align="center">
  <b>Paste a document, pick a format, get the result.</b><br>
  XML ⇄ JSON ⇄ YAML conversion, XSD generation and XSD validation, in one web page.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white" alt="Node.js 18+">
  <img src="https://img.shields.io/badge/tests-10%20passing-4f5bff" alt="10 tests passing">
  <img src="https://img.shields.io/badge/framework-none-1424c8" alt="No framework">
</p>

---

## Quick start

```bash
npm install
npm run web        # then open http://localhost:3000
```

Node.js 18 or later. To run the tests: `npm test`.

> Also available in Java (Jakarta EE): [datamorph-java](https://github.com/El-OuadeghyryMalak1/datamorph-java). Same interface, same API.

## The two tabs

**Convert**: pick a source and a target, then press **Convert** (or Ctrl + Enter).

<img src="docs/convert.jpg" alt="Convert tab: XML converted to JSON" width="100%">

**Validate with XSD**: paste an XML and an XSD, then press **Check document**. Click an error to jump to its line.

<img src="docs/validate.jpg" alt="Validate tab: the faulty line is selected" width="100%">

## Try it in one minute

1. Click **Example**: a small library of books appears in XML.
2. Choose **JSON** as target, then **Convert**.
3. Choose **XSD** as target: the schema is generated from the data.
4. Click **Validate with this XSD →**: the document is valid ✓.
5. In `document.xml`, change `year="1965"` to `year="unknown"`, then **Check document**: the error points to line 3 ✗.
6. Back in Convert, press **⇄ Swap** to convert the result back to XML.

## One document, three formats

JSON and YAML have no attributes, so DataMorph uses three small rules: `@` for an attribute, `#text` for the text next to attributes, and an array for a repeated element. Values stay text, so a round trip gives back the same document.

<table>
<tr><th>XML</th><th>JSON</th><th>YAML</th></tr>
<tr>
<td>

```xml
<book year="1965">
  <title>Dune</title>
  <price currency="MAD">120.50</price>
</book>
```

</td>
<td>

```json
{
  "book": {
    "@year": "1965",
    "title": "Dune",
    "price": {
      "@currency": "MAD",
      "#text": "120.50"
    }
  }
}
```

</td>
<td>

```yaml
book:
  '@year': '1965'
  title: Dune
  price:
    '@currency': MAD
    '#text': '120.50'
```

</td>
</tr>
</table>

## How it works

Every format is read into **one object tree**, then written in the target format. A new format only needs a reader and a writer.

```mermaid
flowchart LR
    X[XML] --> T((object tree))
    J[JSON] --> T
    Y[YAML] --> T
    T --> X2[XML]
    T --> J2[JSON]
    T --> Y2[YAML]
    T --> S[XSD schema]
```

## How the XSD is guessed

The generator compares every occurrence of each element in the document:

| It sees… | It writes… |
|---|---|
| an element repeated | `maxOccurs="unbounded"` |
| an element missing somewhere | `minOccurs="0"` |
| an attribute always present | `use="required"` |
| values like `1965`, `8` | `xs:integer` |
| values like `120.50` | `xs:decimal` |
| `true` / `false`, `2025-01-31`, `2025-01-31T10:00:00` | `xs:boolean`, `xs:date`, `xs:dateTime` |
| anything else | `xs:string` |

## Errors you may see

| Input | Message |
|---|---|
| `<a><b></a>` | `Invalid XML. Line 1, column 7: Expected closing tag 'b' …` |
| `{"a":1,"b":2}` to XML | `Exactly one root key is required: it becomes the root element of the XML.` |
| empty editor | `The input is empty.` |
| XML that breaks the schema | `Line 3: … 'unknown' is not a valid value of the atomic type 'xs:integer'.` |

## Code map

| File | Job |
|---|---|
| `src/server.js` | Web server: serves the page and the two API routes |
| `src/convert.js` | Picks the reader and the writer for each format |
| `src/xml.js` | XML ⇄ object tree with the `@` / `#text` rules |
| `src/xsd.js` | Generates the XSD from an object tree |
| `src/validate.js` | Checks an XML against an XSD (libxml2) |
| `public/` | The page: `index.html`, `style.css`, `app.js` |
| `test/converter.test.js` | 10 automated tests |

**Libraries:** `fast-xml-parser` (XML), `js-yaml` (YAML), `xmllint-wasm` (XSD validation). The server uses Node's built-in `http` module, with no framework.

## API

```bash
curl -X POST http://localhost:3000/api/convert \
  -H "Content-Type: application/json" \
  -d '{"from":"xml","to":"json","input":"<note>hello</note>"}'
```

| Route | Body | Answer |
|---|---|---|
| `POST /api/convert` | `from` (xml, json, yaml), `to` (xml, json, yaml, xsd), `input` | `{ result }` |
| `POST /api/validate` | `xml`, `xsd` | `{ valid, errors }` |

A wrong input returns `400 { error }`.

## Good to know

- 2 MB maximum per request.
- JSON and YAML need exactly one root key, which becomes the XML root.
- The XSD is guessed from one example: a closed list of values stays `xs:string`.
- Siblings with different names lose their order (`a, b, a`), and text mixed with elements is grouped in `#text`.
- XML comments and processing instructions are dropped.

---

<p align="center"><sub>Data Exchange & Interoperability module · Master WISD · FSDM Fez</sub></p>
