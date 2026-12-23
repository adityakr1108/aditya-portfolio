import { cp, mkdir } from 'node:fs/promises';

// The Pages output contains only public files. Secrets and functions stay outside.
const files = ['index.html', 'styles.css', 'script.js', 'architecture.js',
  'showcase.js', 'showcase.css', 'contact.js', 'contact.css', 'assets'];
await mkdir('dist', { recursive: true });
for (const file of files) {
  await cp(file, 'dist/' + file, { recursive: true });
}
console.log('Built the public portfolio in dist/.');
