import test from 'node:test';
import assert from 'node:assert/strict';

import { toCsv, quoteField, neutralizeFormula } from '../public/csv.js';

test('plain fields are not quoted', () => {
  assert.equal(quoteField('hello'), 'hello');
  assert.equal(quoteField('world 123'), 'world 123');
});

test('fields with commas are quoted', () => {
  assert.equal(quoteField('a,b'), '"a,b"');
});

test('fields with double quotes are quoted and quotes doubled', () => {
  assert.equal(quoteField('say "hi"'), '"say ""hi"""');
});

test('fields with newlines are quoted', () => {
  assert.equal(quoteField('line1\nline2'), '"line1\nline2"');
  assert.equal(quoteField('line1\r\nline2'), '"line1\r\nline2"');
});

test('neutralizes formula injection for =, +, - and @', () => {
  assert.equal(neutralizeFormula('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(neutralizeFormula('+1'), "'+1");
  assert.equal(neutralizeFormula('-1'), "'-1");
  assert.equal(neutralizeFormula('@SUM'), "'@SUM");
});

test('neutralized fields are still quoted when needed', () => {
  assert.equal(quoteField('=a,b'), '"\'=a,b"');
  assert.equal(quoteField('=say "hi"'), '"\'=say ""hi"""');
});

test('toCsv emits header row and CRLF line endings', () => {
  const csv = toCsv(
    [
      { name: 'Alice', score: 10 },
      { name: 'Bob', score: 20 },
    ],
    { columns: ['name', 'score'] }
  );
  assert.equal(csv, 'name,score\r\nAlice,10\r\nBob,20');
});

test('toCsv can omit header row', () => {
  const csv = toCsv([{ name: 'Alice' }], { columns: ['name'], includeHeader: false });
  assert.equal(csv, 'Alice');
});

test('toCsv handles array entries', () => {
  const csv = toCsv(
    [
      ['a', 'b,c'],
      ['d', 'e'],
    ],
    { includeHeader: false }
  );
  assert.equal(csv, 'a,"b,c"\r\nd,e');
});

test('toCsv protects against formula injection', () => {
  const csv = toCsv([{ value: '=1+1' }, { value: '+1' }, { value: '-1' }, { value: '@x' }], {
    columns: ['value'],
    includeHeader: false,
  });
  assert.equal(csv, "'=1+1\r\n'+1\r\n'-1\r\n'@x");
});

test('toCsv handles empty input', () => {
  assert.equal(toCsv([]), '');
});

test('neutralizes leading tab and carriage return', () => {
  assert.equal(neutralizeFormula('\t=1'), "'\t=1");
  assert.equal(quoteField('\r=1'), "\"'\r=1\"");
});

test('nested objects and arrays are serialized as JSON', () => {
  assert.equal(quoteField(['a', 'b']), '"[""a"",""b""]"');
  assert.equal(quoteField({ k: 1 }), '"{""k"":1}"');
});

test('null and undefined become empty cells', () => {
  assert.equal(quoteField(null), '');
  assert.equal(quoteField(undefined), '');
});

test('toCsv supports a custom line ending', () => {
  const csv = toCsv([{ a: 1 }, { a: 2 }], { columns: ['a'], lineEnding: '\n' });
  assert.equal(csv, 'a\n1\n2');
});

test('toCsv can prefix a UTF-8 BOM', () => {
  const csv = toCsv([{ a: 'é' }], { columns: ['a'], bom: true });
  assert.equal(csv.charCodeAt(0), 0xfeff);
  assert.equal(csv.slice(1), 'a\r\né');
});

test('inferred columns cover keys from every entry', () => {
  const csv = toCsv([{ a: 1 }, { a: 2, b: 3 }]);
  assert.equal(csv, 'a,b\r\n1,\r\n2,3');
});

test('custom headers replace column keys in the header row', () => {
  const csv = toCsv([{ n: 'x' }], { columns: ['n'], headers: ['Name'] });
  assert.equal(csv, 'Name\r\nx');
});
