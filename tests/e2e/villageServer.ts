/// <reference types="node" />
import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const FOLDER = resolve('server');
const WRANGLER = resolve(FOLDER, 'node_modules/wrangler/bin/wrangler.js');
/** The tools of the server are installed on their own, see server/README.md. */
export const canRunVillage = existsSync(WRANGLER);

const encode = (value: unknown) => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url');

/** The real server of the world on this computer, and a stand-in for Supabase that signs logins. */
export class VillageServer {
  private child: ChildProcess | null = null;
  private keys: CryptoKeyPair | null = null;
  private project: Server | null = null;
  /** What the server keeps on this computer. Two of them cannot share it. */
  private folder = '';

  /** port: of the server. Tests that run at the same time need one each. */
  readonly port: number;
  constructor(port: number) {
    this.port = port;
  }

  get url(): string { return `ws://127.0.0.1:${this.port}`; }
  private get projectUrl(): string { return `http://127.0.0.1:${(this.project!.address() as AddressInfo).port}`; }

  async start(): Promise<void> {
    this.keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
    const jwk = await crypto.subtle.exportKey('jwk', this.keys.publicKey);
    // Like the real one, it takes a moment to answer.
    this.project = createServer((_request, response) => void setTimeout(() => response.setHeader('content-type', 'application/json').end(JSON.stringify({ keys: [{ ...jwk, kid: 'tes', alg: 'ES256' }] })), 200));
    await new Promise<void>((done) => this.project!.listen(0, '127.0.0.1', done));
    this.folder = mkdtempSync(join(tmpdir(), 'sanverse-dunia-'));
    this.child = spawn(process.execPath, [WRANGLER, 'dev', '--ip', '127.0.0.1', '--port', String(this.port), '--inspector-port', String(this.port + 1000), '--var', `SUPABASE_URL:${this.projectUrl}`, '--persist-to', this.folder, '--show-interactive-dev-session=false'], { cwd: FOLDER, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' }, stdio: 'pipe' });
    let said = '';
    this.child.stdout!.on('data', (text) => { said += text; });
    this.child.stderr!.on('data', (text) => { said += text; });
    for (let attempt = 0; attempt < 150; attempt += 1) {
      if (this.child.exitCode !== null) break;
      if (await fetch(this.url.replace('ws', 'http')).then((answer) => answer.ok, () => false)) return;
      await new Promise((done) => setTimeout(done, 200));
    }
    this.stop();
    throw new Error(`The server of the world does not start.\n${said}`);
  }

  stop(): void {
    // On Windows, the server runs on without the program that started it.
    if (this.child?.pid && this.child.exitCode === null) {
      if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(this.child.pid), '/t', '/f']);
      else this.child.kill();
    }
    this.child = null;
    this.project?.close();
    this.project = null;
    try {
      if (this.folder) rmSync(this.folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    } catch { /* The server still holds on to it. It lies among the temporary files, which are cleaned up anyway. */ }
    this.folder = '';
  }

  /** A login like the ones from Supabase. change: what is different about it. */
  async login(account: string, change: Record<string, unknown> = {}): Promise<string> {
    const text = `${encode({ alg: 'ES256', typ: 'JWT', kid: 'tes' })}.${encode({ iss: `${this.projectUrl}/auth/v1`, aud: 'authenticated', sub: account, exp: Math.floor(Date.now() / 1000) + 3600, ...change })}`;
    const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, this.keys!.privateKey, new TextEncoder().encode(text));
    return `${text}.${Buffer.from(signature).toString('base64url')}`;
  }
}
