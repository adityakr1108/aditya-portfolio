import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';

// The Pages output contains only public files. Secrets and functions stay outside.
const files = ['styles.css', 'script.js', 'pipelines.js', 'architecture.js',
  'showcase.js', 'showcase.css', 'contact.js', 'contact.css', 'assets', 'post-types.js', 'post-visual.js', 'story.js', 'story-visual.js'];
const preview = process.argv.includes('--local-pipelines');
const output = preview ? '.preview' : 'dist';
await mkdir(output, { recursive: true });
for (const file of files) {
  await cp(file, output + '/' + file, { recursive: true });
}
// A favicon can't load external images. Embed the original hero portrait
// and frame the face in a square so it stays recognizable at tab size.
const portrait = await readFile('assets/aditya-portrait.webp');
const icon = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="210 0 760 760">
  <image width="1122" height="1402" href="data:image/webp;base64,${portrait.toString('base64')}"/>
</svg>`;
await writeFile(output + '/favicon.svg', icon);
let html = (await readFile('index.html', 'utf8')).replace(
  'rel="icon" type="image/webp" href="assets/aditya-portrait.webp"',
  'rel="icon" type="image/svg+xml" href="favicon.svg"'
);
if (preview) {
  await mkdir('.preview/pipelines', { recursive: true });
  for (const file of ['hourly', 'dependencies', 'daily', 'flows', 'feeder']) {
    await cp('local-pipelines/' + file + '.jpg', '.preview/pipelines/' + file + '.jpg');
  }
  html = html.replace('<html lang="en">', '<html lang="en" data-local-pipelines>');
}
await writeFile(output + '/index.html', html);
console.log(preview ? 'Built a private preview in .preview/.' : 'Built the public portfolio in dist/.');
