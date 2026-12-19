import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const baseline = JSON.parse(await readFile(new URL('../ui-baseline.json', import.meta.url), 'utf8'));
const changed = [];
for (const [file, expected] of Object.entries(baseline)) {
  const content = await readFile(new URL('../' + file, import.meta.url)).catch(error => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  const actual = content && createHash('sha256').update(content).digest('hex');
  if (actual !== expected) changed.push(file);
}

if (changed.length) {
  console.error('ORRION UI baseline changed:\n' + changed.map(file => '  ' + file).join('\n'));
  console.error('Restore these files or update the baseline after an explicitly approved UI change.');
  process.exitCode = 1;
} else {
  console.log('ORRION UI baseline verified.');
}
