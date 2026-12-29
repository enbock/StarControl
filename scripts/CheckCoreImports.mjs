import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const projectRoot = path.resolve(import.meta.dirname, '..');
const coreDirectory = path.join(projectRoot, 'src', 'Core');

const moduleSpecifierPatterns = [
  /\b(?:import|export)\s+(?:type\s+)?[^;'"]*?from\s*(['"])([^'"]+)\1/g,
  /\bimport\s*(['"])([^'"]+)\1/g,
  /\bimport\s*\(\s*(['"])([^'"]+)\1\s*\)/g,
];

function findCoreTypeScriptFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      return findCoreTypeScriptFiles(entryPath);
    }
    const isCoreTypeScriptFile = entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts');
    return isCoreTypeScriptFile ? [entryPath] : [];
  });
}

function collectSpecifiers(source) {
  return moduleSpecifierPatterns.flatMap((pattern) => {
    pattern.lastIndex = 0;
    return Array.from(source.matchAll(pattern), (match) => match[2]);
  });
}

function isAllowedSpecifier(file, specifier) {
  if (!specifier.startsWith('./') && !specifier.startsWith('../')) {
    return false;
  }
  const resolvedPath = path.resolve(path.dirname(file), specifier);
  const relativeToCore = path.relative(coreDirectory, resolvedPath);
  const escapesCore = relativeToCore === '..' || relativeToCore.startsWith(`..${path.sep}`);
  return !escapesCore && !path.isAbsolute(relativeToCore);
}

function formatProjectPath(file) {
  return path.relative(projectRoot, file).split(path.sep).join('/');
}

const violations = findCoreTypeScriptFiles(coreDirectory).flatMap((file) =>
  collectSpecifiers(readFileSync(file, 'utf8'))
    .filter((specifier) => !isAllowedSpecifier(file, specifier))
    .map((specifier) => `${formatProjectPath(file)}: ${specifier} is not allowed in src/Core`),
);

for (const violation of violations) {
  console.error(violation);
}
process.exitCode = violations.length === 0 ? 0 : 1;
