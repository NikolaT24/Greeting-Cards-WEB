import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

// Use a fresh session store and an OS-assigned port for every PHP test process.
export async function startServer(env = {}) {
  const sessions = await mkdtemp(join(tmpdir(), 'greeting-cards-'));
  const inherited = { ...process.env };
  for (const key of Object.keys(inherited)) {
    if (key.startsWith('CARD_')) delete inherited[key];
  }
  const server = spawn(
    'php',
    ['-d', 'session.save_path=' + sessions, '-S', '127.0.0.1:0', '-t', 'public'],
    {
      env: { ...inherited, CARD_MAIL_ENABLED: '0', ...env },
      stdio: ['ignore', 'ignore', 'pipe'],
    },
  );
  const lines = createInterface({ input: server.stderr });
  async function stop() {
    if (server.pid && server.exitCode === null && server.signalCode === null) {
      const closed = once(server, 'close');
      server.kill();
      await closed;
    }
    await rm(sessions, { recursive: true, force: true });
  }
  let timer;
  try {
    const url = await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new Error('PHP startup timed out')), 10000);
      server.on('error', reject);
      server.on('exit', (code) => reject(new Error('PHP exited with code ' + code)));
      lines.on('line', (line) => {
        const match = line.match(/http:\/\/127\.0\.0\.1:\d+/);
        if (match) resolve(match[0]);
      });
    });
    return { url, stop };
  } catch (error) {
    await stop();
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
