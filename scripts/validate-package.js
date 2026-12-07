'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const sourceEntries = [
  'colorpicker.js',
  'src/colorpicker.js',
  'colorpicker.mjs',
  'jquery.colorpicker.js',
  'jquery.colorpicker.mjs',
  'i18n',
  'parsers',
  'parts',
  'swatches'
];
const jsonFiles = [
  'package.json',
  '.eslintrc.json',
  '.stylelintrc'
];

function collectJavaScript(entry, files) {
  const absolute = path.join(root, entry);
  const stat = fs.statSync(absolute);

  if (stat.isDirectory()) {
    fs.readdirSync(absolute).sort().forEach((name) => {
      collectJavaScript(path.join(entry, name), files);
    });
    return;
  }

  if (/\.m?js$/.test(entry)) {
    files.push(entry);
  }
}

function validateJson(file) {
  const content = fs.readFileSync(path.join(root, file), 'utf8');
  JSON.parse(content);
  process.stdout.write(`valid JSON: ${file}\n`);
}

function validateJavaScript(file) {
  const result = spawnSync(process.execPath, ['--check', path.join(root, file)], {
    encoding: 'utf8'
  });

  if (result.status !== 0) {
    process.stderr.write(result.stderr || result.stdout);
    throw new Error(`JavaScript syntax check failed: ${file}`);
  }

  process.stdout.write(`valid JavaScript: ${file}\n`);
}

try {
  jsonFiles.forEach(validateJson);

  const javaScriptFiles = [];
  sourceEntries.forEach((entry) => collectJavaScript(entry, javaScriptFiles));
  javaScriptFiles.forEach(validateJavaScript);

  if (javaScriptFiles.length === 0) {
    throw new Error('No JavaScript source files were found');
  }

  process.stdout.write(`validated ${javaScriptFiles.length} JavaScript files\n`);
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exit(1);
}
