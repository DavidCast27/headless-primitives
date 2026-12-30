// Writes a CommonJS copy (.d.cts) of every declaration in dist/. Run it from a package, after tsc.
// TypeScript reads the module format of a declaration from its extension, and the .d.ts files
// describe the ES module. Without these copies, a `require` of the UMD bundle has no types.
import { globSync, readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";

const manifest = JSON.parse(readFileSync("package.json", "utf8"));
const dependencies = { ...manifest.dependencies, ...manifest.peerDependencies };

/** The other packages of the workspace run this script too, so they have CommonJS declarations. */
function isWorkspacePackage(specifier) {
  const name = specifier.split("/", specifier.startsWith("@") ? 2 : 1).join("/");
  return dependencies[name]?.startsWith("workspace:") ?? false;
}

/** Lists what to change in an ES module declaration, as [position, length to remove, text]. */
function commonJsEdits(file, sourceFile) {
  const edits = [];
  const unsupported = (node, reason) =>
    new Error(`${file}: cannot write a CommonJS declaration for \`${node.getText()}\`: ${reason}`);

  /** Returns false when the specifier names another package. */
  function rewriteRelative(node, specifier) {
    if (!/^\.\.?\//.test(specifier.text)) return false;
    if (!specifier.text.endsWith(".js")) {
      throw unsupported(node, "the specifier has no .js extension");
    }
    edits.push([specifier.end - '.js"'.length, ".js".length, ".cjs"]);
    return true;
  }

  // Any other dependency may be an ES module, which CommonJS cannot load. The bundle has its
  // code inside, so only its types are needed, and those can be read through `import`.
  function loadTypesOnly(node, specifier) {
    if (node.attributes) throw unsupported(node, "it already has import attributes");
    if (ts.isExportDeclaration(node)) {
      if (!node.isTypeOnly) throw unsupported(node, "it would export no values");
    } else {
      makeTypeOnly(node);
    }
    edits.push([specifier.end, 0, ' with { "resolution-mode": "import" }']);
  }

  function makeTypeOnly(node) {
    const clause = node.importClause;
    if (!clause) throw unsupported(node, "it imports no types");
    if (clause.isTypeOnly) return;
    if (clause.name && clause.namedBindings) {
      throw unsupported(node, "a type-only import takes a default or named bindings, not both");
    }
    const { namedBindings } = clause;
    if (namedBindings && ts.isNamedImports(namedBindings)) {
      const inline = namedBindings.elements.find((element) => element.isTypeOnly);
      if (inline) throw unsupported(node, `"type ${inline.name.text}" is marked inline`);
    }
    edits.push([node.getStart() + "import".length, 0, " type"]);
  }

  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      const specifier = node.moduleSpecifier;
      if (specifier && !rewriteRelative(node, specifier) && !isWorkspacePackage(specifier.text)) {
        loadTypesOnly(node, specifier);
      }
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      const specifier = node.argument.literal;
      if (!rewriteRelative(node, specifier) && !isWorkspacePackage(specifier.text)) {
        if (node.attributes) throw unsupported(node, "it already has import attributes");
        edits.push([specifier.end, 0, ', { with: { "resolution-mode": "import" } }']);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sourceFile);
  return edits;
}

const declarations = globSync("dist/**/*.d.ts");
if (declarations.length === 0) throw new Error(`${manifest.name}: tsc emitted no declarations`);

for (const file of declarations) {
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
