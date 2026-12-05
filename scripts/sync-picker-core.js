const {execFileSync} = require('node:child_process');
const {readFileSync, writeFileSync} = require('node:fs');
const {resolve} = require('node:path');

const [checkout, revision] = process.argv.slice(2);
if (!checkout || !revision || !/^[0-9a-f]{40}$/i.test(revision)) {
    throw new Error('Usage: node scripts/sync-picker-core.js <picker-core checkout> <full commit SHA>');
}

const source = execFileSync('git', ['-C', resolve(checkout), 'show', revision + ':index.js'], {encoding: 'utf8'});
const strict = "\n'use strict';\n\n";
const exportsLine = '\n\nmodule.exports = {layoutTable, placePopup};\n';
if (!source.includes(strict) || !source.endsWith(exportsLine)) {
    throw new Error('Unexpected picker-core source format');
}
const code = source.replace(strict, '\n\n').slice(0, -exportsLine.length);
const start = '    // BEGIN GENERATED PICKER CORE';
const end = '    // END GENERATED PICKER CORE';
const output = resolve(__dirname, '../colorpicker.js');
const current = readFileSync(output, 'utf8');
const startIndex = current.indexOf(start);
const endIndex = current.indexOf(end);
if (startIndex < 0 || endIndex <= startIndex) throw new Error('Missing picker-core markers');
const indented = code.split('\n').map(line => line && '    ' + line).join('\n');
writeFileSync(output, current.slice(0, startIndex) + start + '\n' +
    '    // Source: vanderlee/picker-core @ ' + revision + '\n' + indented + '\n' + current.slice(endIndex));
