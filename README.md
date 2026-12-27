# DataMorph (Node.js)

A **Node.js** web app that converts data between **XML, JSON and YAML**,
**generates an XSD schema** from a document, and **validates** an XML document against an XSD.

Lab project for the *Data Exchange and Interoperability* module (Master WISD, FSDM Fez).

## Run the project

Requirements: Node.js 18 or later.

```bash
npm install
npm run web      # web interface: http://localhost:3000
npm test         # automated tests
```

## What the app does

**Convert tab**: pick a **source** format (XML, JSON, YAML) and a **target** format (XML, JSON, YAML, XSD).
Choosing XSD as the target generates a schema from your data.

**Validate with XSD tab**: paste an XML document and an XSD schema, then click **Check document**.
Each error shows its line; clicking it selects that line in the document.
After generating an XSD, the **Validate with this XSD** button fills this tab for you.

## How it works

```
text (XML | JSON | YAML) ──read──▶ JavaScript object tree ──write──▶ text (XML | JSON | YAML | XSD)
```

JSON and YAML have no attributes, so the app uses these rules:

| In XML                                      | In JSON / YAML     |
|---------------------------------------------|--------------------|
| attribute `year="1965"`                     | key `"@year"`      |
| text of an element that also has attributes | key `"#text"`      |
| repeated element                            | array `[ ... ]`    |

**XSD generation**: for each element, the app looks at every occurrence in the document:
- a repeated element gets `maxOccurs="unbounded"`, an element that is sometimes missing gets `minOccurs="0"`;
- an attribute present every time gets `use="required"`;
- the type is guessed from the values: `xs:integer`, `xs:decimal`, `xs:boolean`, `xs:date`, `xs:dateTime`, otherwise `xs:string`.

**Validation**: `xmllint-wasm` (libxml2 compiled to WebAssembly). Nothing else to install, and no access to the server's files.

## API

| Request               | Body (JSON)                    | Response                                     |
|-----------------------|--------------------------------|----------------------------------------------|
| `POST /api/convert`   | `{ "from", "to", "input" }`    | `{ "result" }` or `400 { "error" }`          |
| `POST /api/validate`  | `{ "xml", "xsd" }`             | `{ "valid", "errors" }` or `400 { "error" }` |

## Command line

```bash
node src/cli.js xml json books.xml                 # prints the JSON
node src/cli.js xml xsd books.xml --out books.xsd  # writes the generated XSD to a file
node src/cli.js validate books.xml books.xsd       # validates
```

## Project structure

```
src/xml.js        XML ⇄ object tree (@ and #text rules), checks that the XML is well-formed
src/xsd.js        generates an XSD from a tree
src/convert.js    source → target conversion
src/validate.js   XML + XSD validation
src/server.js     web server (Node's http module, no framework)
src/cli.js        command line
public/           web interface (index.html, style.css, app.js)
test/             tests (node:test)
```

## Known limitations

- Values stay **strings** in JSON/YAML (`"1965"`, not `1965`).
- The generated XSD is **guessed** from a single document, so it may need manual tweaks
  (for example, a closed list of values becomes `xs:string`).
- The order of mixed children with different names (`a, b, a`) is not kept, and mixed content
  (text and elements interleaved, as in XHTML) is not supported.
