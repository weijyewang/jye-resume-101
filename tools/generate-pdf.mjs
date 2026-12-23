// Prints the running site to the downloadable PDF, keeping its on-screen design.
// Usage: start the site (npm start resume), then run: node tools/generate-pdf.mjs
import { spawn } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const url = process.env.RESUME_URL ?? 'http://localhost:4200/';
const chrome =
  process.env.CHROME_PATH ??
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const output =
  process.argv[2] ?? 'apps/resume/src/assets/wei-jye-wang-resume.pdf';

// Fits the desktop layout to two A4 pages: Nintex on the first, the rest on the second.
const pdfStyles = `
  * { print-color-adjust: exact !important; }
  jye-resume { --body: #dedcd5 !important; line-height: 1.48 !important; }
  .skip-link, .pdf-link, footer { display: none !important; }

  /* Positioned like the header, so the PDF's text order starts with the name. */
  .contact, .page { position: relative; }

  .masthead { min-height: 24rem !important; grid-template-columns: minmax(0, 1fr) 21rem !important; }
  .masthead-copy { padding: 3.25rem 0 7.5rem !important; }
  .portrait { width: 26rem !important; }
  .portrait, .portrait-photo { -webkit-mask-image: none !important; mask-image: none !important; }
  .contact { padding-block: 1rem !important; }
  section { margin-top: 2.5rem !important; }
  h2 { margin-bottom: 1.25rem !important; break-after: avoid; }
  main > section:first-child { margin-top: 1.25rem !important; }
  main > section:first-child h2 { margin-bottom: 1rem !important; }
  .job { padding: 1.75rem 0 !important; break-inside: avoid; }
  .job:first-of-type { padding: 1.5rem 0 0 !important; }
  .job:nth-of-type(2) { break-before: page; border-top: 0 !important; padding-top: 4rem !important; }
  .position + .position { margin-top: 1.5rem !important; }
  .job:first-of-type .position li + li { margin-top: 0.3rem !important; }
  main > section:nth-child(n + 2), .pair section { margin-top: 3.5rem !important; }
  .skills > div, .pair { break-inside: avoid; }
`;

const browser = spawn(chrome, [
  '--headless',
  '--no-first-run',
  '--remote-debugging-port=0',
  `--user-data-dir=${await mkdtemp(join(tmpdir(), 'resume-pdf-'))}`,
  'about:blank',
]);

try {
  const endpoint = await new Promise((resolve, reject) => {
    let log = '';
    browser.stderr.on('data', (chunk) => {
      log += chunk;
      const match = log.match(/ws:\/\/[^\s]+/);
      if (match) resolve(new URL(match[0]));
    });
    browser.on('error', reject);
    browser.on('exit', () => reject(new Error(`Chrome closed early.\n${log}`)));
  });

  const targets = await (await fetch(`http://${endpoint.host}/json`)).json();
  const socket = new WebSocket(
    targets.find((target) => target.type === 'page').webSocketDebuggerUrl
  );
  await new Promise((resolve) => socket.addEventListener('open', resolve));

  let id = 0;
  const pending = new Map();
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id);
    if (message.error) request.reject(new Error(message.error.message));
    else request.resolve(message.result);
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      pending.set(++id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });

  await send('Emulation.setEmulatedMedia', {
    media: 'screen',
    features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
  });
  const { errorText } = await send('Page.navigate', { url });
  if (errorText) throw new Error(`Could not open ${url}: ${errorText}`);

  const { exceptionDetails } = await send('Runtime.evaluate', {
    awaitPromise: true,
    expression: `(async () => {
      const deadline = Date.now() + 15000;
      while (!document.querySelector('.portrait-photo')) {
        if (Date.now() > deadline) throw new Error('The resume did not load');
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      const style = document.createElement('style');
      style.textContent = ${JSON.stringify(pdfStyles)};
      document.head.append(style);
      await document.fonts.ready;
      await Promise.all([...document.images].map((image) => image.decode()));

      // Some PDF viewers, including macOS Preview, draw CSS masks incorrectly,
      // so merge the portrait, its fade and its dark backing into one image.
      const photo = document.querySelector('.portrait-photo');
      const { naturalWidth: width, naturalHeight: height } = photo;
      const layer = () => {
        const canvas = Object.assign(document.createElement('canvas'), { width, height });
        return [canvas, canvas.getContext('2d')];
      };
      const [faded, fade] = layer();
      fade.drawImage(photo, 0, 0, width, height);
      const gradient = fade.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0.66, '#000');
      gradient.addColorStop(0.99, 'transparent');
      fade.globalCompositeOperation = 'destination-in';
      fade.fillStyle = gradient;
      fade.fillRect(0, 0, width, height);
      const [merged, merge] = layer();
      merge.filter = 'brightness(0.1)';
      merge.drawImage(photo, 0, 0, width, height);
      merge.filter = 'none';
      merge.drawImage(faded, 0, 0);
      document.querySelector('.portrait-backing').remove();
      photo.src = merged.toDataURL('image/png');
      await photo.decode();
    })()`,
  });
  if (exceptionDetails) throw new Error(exceptionDetails.exception.description);

  const { data } = await send('Page.printToPDF', {
    printBackground: true,
    paperWidth: 8.27,
    paperHeight: 11.69,
    marginTop: 0,
    marginBottom: 0,
    marginLeft: 0,
    marginRight: 0,
    scale: 0.675,
    generateTaggedPDF: true,
  });
  await writeFile(output, Buffer.from(data, 'base64'));
  console.log(`Saved ${output}`);
  socket.close();
} finally {
  browser.removeAllListeners('exit');
  browser.kill();
}
