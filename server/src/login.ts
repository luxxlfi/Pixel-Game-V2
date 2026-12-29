interface Key extends JsonWebKey { kid?: string }

/** Milliseconds that the keys are kept, and between two looks for one that is not among them. */
const [KEEP, LOOK] = [600_000, 30_000];

const bytes = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (letter) => letter.charCodeAt(0));
const read = (text: string) => JSON.parse(new TextDecoder().decode(bytes(text))) as Record<string, unknown>;

/** Finds out which account a login belongs to. Only Supabase can sign one, and anybody can check that with its public keys. */
export class Logins {
  private keys: Key[] = [];
  private at = 0;
  /** The last look for the keys. Whoever comes while it is still on its way waits for it, too. */
  private looking: Promise<void> = Promise.resolve();

  constructor(private readonly project: string) {}

  /** The id of the account, or null if this is not a login that counts. */
  async accountOf(token: string): Promise<string | null> {
    try {
      const [head, body, signature] = token.split('.');
      const { alg, kid } = read(head);
      if (alg !== 'ES256' || typeof kid !== 'string' || !signature) return null;
      const jwk = await this.keyOf(kid);
      if (!jwk) return null;
      const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      if (!await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, bytes(signature), new TextEncoder().encode(`${head}.${body}`))) return null;
      const { exp, iss, aud, sub } = read(body);
      const isValid = typeof exp === 'number' && exp * 1000 > Date.now() && iss === `${this.project}/auth/v1` && aud === 'authenticated';
      return isValid && typeof sub === 'string' && sub ? sub : null;
    } catch {
      return null;
    }
  }

  private async keyOf(kid: string): Promise<Key | undefined> {
    const find = () => this.keys.find((key) => key.kid === kid);
    if (Date.now() - this.at >= (find() ? KEEP : LOOK)) {
      this.at = Date.now();
      this.looking = this.fetchKeys();
    }
    await this.looking;
    return find();
  }

  private async fetchKeys(): Promise<void> {
    try {
      const answer = await fetch(`${this.project}/auth/v1/.well-known/jwks.json`);
      if (answer.ok) this.keys = ((await answer.json()) as { keys: Key[] }).keys;
    } catch { /* The keys from before still count. */ }
  }
}

/** A name for an account that says nothing about it, and that is the same every time. */
export async function markOf(account: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`sanverse:${account}`));
  return [...new Uint8Array(hash).slice(0, 8)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}
