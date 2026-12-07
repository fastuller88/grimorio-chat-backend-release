const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const fields =
  /^(?:content|instructions?|prompt|text|examples?|description|semanticDescription|model|primaryModel|fallbackModel|contentHash|maxOutputTokens|maxMessages|maxTurns|maxCharactersPerTurn|maxCharactersTotal|maxEstimatedTokens)$/i;
function inspectDeclaration(text, file = 'contract.d.ts') {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const findings = [];
  const add = (node, rule) =>
    findings.push({
      file,
      line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
      rule,
    });
  const containsLiteral = (node) => {
    if (ts.isLiteralTypeNode(node))
      return ts.isStringLiteral(node.literal) || ts.isNumericLiteral(node.literal);
    if (ts.isUnionTypeNode(node) || ts.isTupleTypeNode(node))
      return (node.types ?? node.elements).some(containsLiteral);
    if (ts.isArrayTypeNode(node)) return containsLiteral(node.elementType);
    if (ts.isTypeOperatorNode(node)) return containsLiteral(node.type);
    return false;
  };
  const visit = (node) => {
    if (ts.isVariableDeclaration(node)) {
      if (
        node.type &&
        ts.isLiteralTypeNode(node.type) &&
        ts.isNumericLiteral(node.type.literal) &&
        !/_SCHEMA_VERSION$/.test(node.name.getText(source))
      )
        add(node, 'constant-numeric-value');
      if (node.initializer !== undefined) add(node, 'declaration-initializer');
      if (node.type && ts.isLiteralTypeNode(node.type) && ts.isStringLiteral(node.type.literal))
        add(node, 'constant-string-value');
    }
    if (
      ts.isLiteralTypeNode(node) &&
      ts.isStringLiteral(node.literal) &&
      (node.literal.text.length > 60 || /[\r\n]/.test(node.literal.text))
    )
      add(node, 'embedded-prose');
    if (
      ts.isPropertySignature(node) &&
      node.type &&
      fields.test(node.name.getText(source).replace(/['"]/g, '')) &&
      containsLiteral(node.type)
    )
      add(node, 'literal-content-or-configuration');
    if (ts.isExportAssignment(node)) add(node, 'exported-value-expression');
    if (ts.isEnumMember(node) && node.initializer !== undefined) add(node, 'enum-initializer');
    if (ts.isFunctionLike(node) && node.body !== undefined) add(node, 'implementation-body');
    ts.forEachChild(node, visit);
  };
  visit(source);
  return findings;
}
function inspectDirectory(directory) {
  return fs.readdirSync(directory).flatMap((name) => {
    const file = path.join(directory, name);
    if (fs.statSync(file).isDirectory()) return inspectDirectory(file);
    return file.endsWith('.d.ts') ? inspectDeclaration(fs.readFileSync(file, 'utf8'), file) : [];
  });
}
if (require.main === module) {
  const findings = inspectDirectory(process.argv[2] ?? 'src/definition-contract/compatibility');
  for (const f of findings) process.stderr.write(`${f.file}:${f.line}: ${f.rule}\n`);
  process.stdout.write(`Compatibility declaration privacy checks: ${findings.length} findings.\n`);
  process.exitCode = findings.length ? 1 : 0;
}
module.exports = { inspectDeclaration, inspectDirectory };
