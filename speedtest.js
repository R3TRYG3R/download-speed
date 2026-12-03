'use strict';

const REQUESTS = 10;
const TIMEOUT_MS = 60_000;

function parseUrl(raw) {
  if (!raw) {
    console.error('Usage: node speedtest.js <url>');
    process.exit(1);
  }
  let url;
  try {
    url = new URL(raw);
  } catch {
    console.error(`Invalid URL: ${raw}`);
    process.exit(1);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    console.error('Only http and https are supported');
    process.exit(1);
  }
  return url;
}

async function download(url) {
  const start = process.hrtime.bigint();

  const res = await fetch(url, {
    headers: { 'cache-control': 'no-cache' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}`);
  }

  let bytes = 0;
  for await (const chunk of res.body) {
    bytes += chunk.length;
  }

  const ms = Number(process.hrtime.bigint() - start) / 1e6;
  return { bytes, ms };
}

function formatBytes(bytes) {
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(2)} MB`;
  if (bytes >= 1e3) return `${(bytes / 1e3).toFixed(2)} KB`;
  return `${bytes} B`;
}

async function main() {
  const url = parseUrl(process.argv[2]);
  console.log(`Downloading ${url} ${REQUESTS} times...\n`);

  let totalBytes = 0;
  let totalMs = 0;

  for (let i = 1; i <= REQUESTS; i++) {
    try {
      const { bytes, ms } = await download(url);
      totalBytes += bytes;
      totalMs += ms;
      console.log(`#${String(i).padStart(2)}  ${formatBytes(bytes).padStart(10)}  ${ms.toFixed(0).padStart(6)} ms`);
    } catch (err) {
      const reason = err.name === 'TimeoutError' ? `timeout after ${TIMEOUT_MS / 1000}s` : err.message;
      console.error(`#${String(i).padStart(2)}  failed: ${reason}`);
      process.exit(1);
    }
  }

  const avgMs = totalMs / REQUESTS;
  const seconds = totalMs / 1000;
  const mbPerSec = totalBytes / 1e6 / seconds;
  const mbitPerSec = mbPerSec * 8;

  console.log('');
  console.log(`Average request time: ${avgMs.toFixed(0)} ms`);
  console.log(`Total downloaded:     ${formatBytes(totalBytes)}`);
  console.log(`Download speed:       ${mbPerSec.toFixed(2)} MB/s (${mbitPerSec.toFixed(2)} Mbit/s)`);
}

main();
