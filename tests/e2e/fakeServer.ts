import type { BrowserContext, Route } from '@playwright/test';

interface Row { id: string; save: Record<string, any>; rev: number }

/**
 * Stands in for Google and Supabase, whatever the address of the project is. One of them can serve several browsers, like the devices of one player.
 * It answers the few requests that the game makes in the way that the real ones do.
 */
export class FakeServer {
  readonly rows = new Map<string, Row>();
  /** Who is chosen on the page of Google. */
  user = { id: '11111111-1111-4111-8111-111111111111', name: 'Budi Tes' };
  /** Whether requests get through, and whether the answers do. */
  online = true;
  answers = true;
  private readonly codes = new Map<string, typeof this.user>();
  /** The logins that are valid, and whose they are. */
  private readonly tokens = new Map<string, string>();

  /** sign: makes a login for an account. The server of the world only accepts real ones. */
  constructor(private readonly sign: (account: string) => string | Promise<string> = (account) => `token.${account}.x`) {}

  get row(): Row | undefined { return this.rows.get(this.user.id); }

  async serve(context: BrowserContext): Promise<void> {
    await context.route(/\/auth\/v1\//, (route) => this.logIn(route));
    await context.route(/\/rest\/v1\/saves/, (route) => this.keep(route));
  }

  private async answer(route: Route, status: number, body?: unknown): Promise<void> {
    await route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: body === undefined ? '' : JSON.stringify(body) });
  }

  private async logIn(route: Route): Promise<void> {
    if (!this.online) return route.abort('internetdisconnected');
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/authorize')) {
      const back = new URL(url.searchParams.get('redirect_to')!);
      const code = `code-${this.codes.size}`;
      this.codes.set(code, { ...this.user });
      const no = new URL(back);
      no.searchParams.set('error', 'access_denied');
      back.searchParams.set('code', code);
      return route.fulfill({ contentType: 'text/html', body: `<h1>Google</h1><a href="${back}">Pilih akun</a><br><a href="${no}">Batal</a>` });
    }
    if (url.pathname.endsWith('/token')) {
      const { auth_code: code } = route.request().postDataJSON() as { auth_code?: string };
      const user = this.codes.get(code ?? '');
      if (!user) return this.answer(route, 400, { code: 400, error_code: 'flow_state_not_found', msg: 'invalid flow state' });
      this.codes.delete(code!);
      const token = await this.sign(user.id);
      this.tokens.set(token, user.id);
      return this.answer(route, 200, { access_token: token, token_type: 'bearer', expires_in: 3600, refresh_token: 'refresh', user: { id: user.id, aud: 'authenticated', email: 'tes@example.com', app_metadata: {}, user_metadata: { full_name: user.name }, created_at: '2026-01-01T00:00:00Z' } });
    }
    return this.answer(route, 204);
  }

  private async keep(route: Route): Promise<void> {
    if (!this.online) return route.abort('internetdisconnected');
    const request = route.request();
    if (request.method() === 'OPTIONS') return this.answer(route, 204);
    const me = this.tokens.get((request.headers().authorization ?? '').replace('Bearer ', ''));
    if (!me) return this.answer(route, 401, { code: '42501', message: 'permission denied for table saves' });
    const url = new URL(request.url());
    const wanted = (name: string) => url.searchParams.get(name)?.replace('eq.', '');
    const row = this.rows.get(me);
    const found = (list: Row[]) => {
      // The database puts the parts of a save into an order of its own.
      const parts = list.map((one) => Object.fromEntries((url.searchParams.get('select') ?? 'id').split(',').map((part) => [part, sorted(one[part as keyof Row])])));
      return this.answer(route, 200, request.headers().accept?.includes('vnd.pgrst.object') ? parts[0] : parts);
    };
    if (request.method() === 'GET') return found(row && wanted('id') === me ? [row] : []);
    const sent = request.postDataJSON() as Row;
    let changed: Row[] = [];
    if (request.method() === 'POST') {
      if (row) return this.answer(route, 409, { code: '23505', message: 'duplicate key value violates unique constraint "saves_pkey"' });
      changed = [sent];
    } else if (row && wanted('id') === me && Number(wanted('rev')) === row.rev) changed = [{ ...row, ...sent }];
    for (const one of changed) this.rows.set(me, one);
    if (!this.answers) return route.abort('connectionreset');
    return found(changed);
  }
}

const sorted = (value: any): unknown => (Array.isArray(value) ? value.map(sorted) : value && typeof value === 'object'
  ? Object.fromEntries(Object.keys(value).sort((one, other) => one.length - other.length || (one < other ? -1 : 1)).map((key) => [key, sorted(value[key])]))
  : value);
