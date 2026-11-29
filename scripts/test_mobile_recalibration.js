const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const tempProfile = path.join(process.env.TEMP || 'C:\\Temp', 'mob_recal_' + Date.now());

const chrome = spawn(chromePath, [
  '--headless=new',
  '--remote-debugging-port=9494',
  '--no-sandbox',
  `--user-data-dir=${tempProfile}`,
  '--window-size=390,844',
  'http://localhost:3000'
]);

async function run() {
  await new Promise(r => setTimeout(r, 4500));
  const pages = await new Promise((resolve, reject) => {
    http.get('http://127.0.0.1:9494/json', res => {
      let d = ''; res.on('data', c => d += c); res.on('end', () => resolve(JSON.parse(d)));
    }).on('error', reject);
  });
  const page = pages.find(p => p.type === 'page') || pages[0];
  const ws = new WebSocket(page.webSocketDebuggerUrl);

  let msgId = 1;
  const send = (method, params = {}) => {
    const id = msgId++;
    return new Promise(resolve => {
      const handler = e => {
        const data = JSON.parse(e.data);
        if (data.id === id) {
          ws.removeEventListener('message', handler);
          resolve(data.result);
        }
      };
      ws.addEventListener('message', handler);
      ws.send(JSON.stringify({ id, method, params }));
    });
  };

  const artifactDir = path.join('C:', 'Users', 'JAIDEV', '.gemini', 'antigravity', 'brain', 'd8894f91-ee83-4605-b7aa-0ba46276ab97');

  ws.onopen = async () => {
    // Emulate iPhone (390 x 844, 2x DPR)
    await send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
      touch: true
    });

    // Wait for 3D model to load
    for (let i = 0; i < 20; i++) {
      const chk = await send('Runtime.evaluate', { expression: '!!window._innerBar', returnByValue: true });
      if (chk.result && chk.result.value) break;
      await new Promise(r => setTimeout(r, 500));
    }
    await new Promise(r => setTimeout(r, 1500));

    // 1. Hero Mobile View
    await send('Runtime.evaluate', {
      expression: `
        (() => {
          window.scrollTo(0, 0);
          window.dispatchEvent(new Event('scroll'));
        })()
      `
    });
    await new Promise(r => setTimeout(r, 1500));
    let snap = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'mob_hero_perfect.png'), Buffer.from(snap.data, 'base64'));
    console.log('Captured mob_hero_perfect.png');

    // 2. Meet Section (Unwrap on mobile)
    await send('Runtime.evaluate', {
      expression: `
        (() => {
          const el = document.getElementById('meet');
          if (el) el.scrollIntoView({ behavior: 'instant', block: 'center' });
          window.dispatchEvent(new Event('scroll'));
        })()
      `
    });
    await new Promise(r => setTimeout(r, 1500));
    snap = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'mob_meet_perfect.png'), Buffer.from(snap.data, 'base64'));
    console.log('Captured mob_meet_perfect.png');

    // 3. Anatomy Section (Exploded view on mobile)
    await send('Runtime.evaluate', {
      expression: `
        (() => {
          const el = document.getElementById('anat');
          if (el) el.scrollIntoView({ behavior: 'instant', block: 'center' });
          window.dispatchEvent(new Event('scroll'));
          const slider = document.getElementById('exr');
          if (slider) {
            slider.value = '100';
            slider.dispatchEvent(new Event('input', { bubbles: true }));
          }
        })()
      `
    });
    await new Promise(r => setTimeout(r, 2000));
    snap = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'mob_anat_exploded_perfect.png'), Buffer.from(snap.data, 'base64'));
    console.log('Captured mob_anat_exploded_perfect.png');

    chrome.kill();
    process.exit(0);
  };
}
run().catch(err => {
  console.error(err);
  try { chrome.kill(); } catch (e) {}
  process.exit(1);
});
