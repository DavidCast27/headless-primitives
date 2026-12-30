// Writes a CommonJS copy (.d.cts) of every declaration in dist/. Run it from a package, after tsc.
// TypeScript reads the module format of a declaration from its extension, and the .d.ts files
// describe the ES module. Without these copies, a `require` of the UMD bundle has no types.
import { globSync, readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";

// A package from outside the workspace may be an ES module, which CommonJS cannot load. The
// bundle has its code inside, so only its types are needed, and those can be read through `import`.
const AS_ES_MODULE = ' with { "resolution-mode": "import" }';
const IN_TYPE_AS_ES_MODULE = ', { with: { "resolution-mode": "import" } }';

const manifest = JSON.parse(readFileSync("package.json", "utf8"));
const dependencies = { ...manifest.dependencies, ...manifest.peerDependencies };

/** A declaration that the source has to write in another way. Its message says how. */
class UnsupportedDeclaration extends Error {}

/** The other packages of the workspace run this script too, so they have CommonJS declarations. */
function isWorkspacePackage(specifier) {
  const name = specifier.split("/", specifier.startsWith("@") ? 2 : 1).join("/");
  return dependencies[name]?.startsWith("workspace:") ?? false;
}

/** The names of an import or export list, without the inline `type` that some may have. */
function namesOf(elements) {
  return elements
    .map(({ propertyName, name }) =>
      propertyName ? `${propertyName.getText()} as ${name.getText()}` : name.getText(),
    )
    .join(", ");
}

/** Lists what to change in an ES module declaration, as [position, length to remove, text]. */
function commonJsEdits(file, sourceFile) {
  const edits = [];
  const replace = (node, text) => edits.push([node.getStart(), node.end - node.getStart(), text]);
  const unsupported = (node, reason) => {
    const [firstLine] = node.getText().split("\n");
    const message = `${file}: no CommonJS declaration for \`${firstLine}\`.\n${reason}`;
    return new UnsupportedDeclaration(message);
  };
  const hasAttributes = (node) =>
    unsupported(node, "It already has import attributes. Remove them in the source.");

  /** Returns false when the specifier names another package. */
  function rewriteRelative(node, specifier) {
    if (!/^\.\.?\//.test(specifier.text)) return false;
    if (!specifier.text.endsWith(".js")) {
      throw unsupported(node, "In the source, give the specifier a .js extension.");
    }
    // The literal ends with its closing quote, and the extension is right before it.
    const extensionStart = specifier.end - ".js".length - 1;
    edits.push([extensionStart, ".js".length, ".cjs"]);
    return true;
  }

  function importTypesOnly(node) {
    const specifier = node.moduleSpecifier.getText();
    const { name, namedBindings } = node.importClause ?? {};
    const bindings = [];
    if (name) bindings.push(name.text);
    if (namedBindings && ts.isNamespaceImport(namedBindings)) {
      bindings.push(`* as ${namedBindings.name.text}`);
    } else if (namedBindings) {
      bindings.push(`{ ${namesOf(namedBindings.elements)} }`);
    }
    if (bindings.length === 0) {
      throw unsupported(
        node,
        "A side-effect import cannot be type-only, and CommonJS cannot load a package that is " +
          `an ES module.\nIn the source, write \`import {} from ${specifier}\`: the bundle still ` +
          "loads the module, and tsc leaves the statement out of the declarations.",
      );
    }
    // A type-only import takes a default binding or a list, not both, so each gets a statement.
    const statements = bindings.map(
      (binding) => `import type ${binding} from ${specifier}${AS_ES_MODULE};`,
    );
    replace(node, statements.join("\n"));
  }

  function exportTypesOnly(node) {
    const specifier = node.moduleSpecifier.getText();
    const list = node.exportClause;
    const named = list && ts.isNamedExports(list);
    if (!node.isTypeOnly && !(named && list.elements.every((element) => element.isTypeOnly))) {
      throw unsupported(
        node,
        "It exports values of a package from outside the workspace, and CommonJS cannot load " +
          "that package if it is an ES module.\nIn the source, export only types " +
          `(\`export type { … } from ${specifier}\`), or import the value and export a constant ` +
          `of this package (\`import { x } from ${specifier}; export const y = x;\`).`,
      );
    }
    const names = named ? `{ ${namesOf(list.elements)} }` : list ? `* as ${list.name.text}` : "*";
    replace(node, `export type ${names} from ${specifier}${AS_ES_MODULE};`);
  }

  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      const specifier = node.moduleSpecifier;
      if (specifier && !rewriteRelative(node, specifier) && !isWorkspacePackage(specifier.text)) {
        if (node.attributes) throw hasAttributes(node);
        if (ts.isImportDeclaration(node)) importTypesOnly(node);
        else exportTypesOnly(node);
      }
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      const specifier = node.argument.literal;
      if (!rewriteRelative(node, specifier) && !isWorkspacePackage(specifier.text)) {
        if (node.attributes) throw hasAttributes(node);
        edits.push([specifier.end, 0, IN_TYPE_AS_ES_MODULE]);
      }
    } else if (ts.isModuleDeclaration(node) && ts.isStringLiteral(node.name)) {
      // `declare module "./a.js"` adds to the types of that module.
      if (!rewriteRelative(node, node.name) && !isWorkspacePackage(node.name.text)) {
        throw unsupported(
          node,
          "It adds types to a package from outside the workspace, and a CommonJS declaration " +
            "cannot name that package if it is an ES module.\nIn the source, declare those " +
            "types in a module of this package.",
        );
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sourceFile);
  return edits;
}

const declarations = globSync("dist/**/*.d.ts");
if (declarations.length === 0) throw new Error(`${manifest.name}: tsc emitted no declarations`);

function writeCommonJsDeclaration(file) {
  const source = readFileSync(file, "utf8");
  const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  // Applied from the end of the file, so that the positions of the edits before stay valid.
  const output = commonJsEdits(file, sourceFile)
    .sort(([a], [b]) => b - a)
    .reduce(
      (text, [position, length, insert]) =>
        text.slice(0, position) + insert + text.slice(position + length),
      source,
    );
  writeFileSync(file.replace(/\.d\.ts$/, ".d.cts"), output);
}

try {
  declarations.forEach(writeCommonJsDeclaration);
} catch (error) {
  if (!(error instanceof UnsupportedDeclaration)) throw error;
  // The message is for the author of the source, and a stack trace would bury it.
  process.stderr.write(`${error.message}\n`);
  process.exit(1);
}
