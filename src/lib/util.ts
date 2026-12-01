// Pure helpers with no React Native imports, so they can be unit tested with plain Node.

/** Normalise what a user types as the server address into "https://host". */
export function normaliseServerUrl(input: string): string {
  let url = (input || '').trim();
  if (!url) return '';
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  return url.replace(/\/+$/, '');
}

/** Compare two dotted versions. Returns -1, 0 or 1. Missing parts count as 0. */
export function compareVersions(a: string, b: string): number {
  const pa = (a || '0').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = (b || '0').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

function stripHtml(s: string): string {
  return s.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Turn a Frappe error response body into one readable sentence. */
export function frappeErrorMessage(body: unknown, status?: number): string {
  if (body && typeof body === 'object') {
    const b = body as Record<string, unknown>;
    if (typeof b._server_messages === 'string') {
      try {
        const msgs = JSON.parse(b._server_messages) as string[];
        const texts = msgs
          .map((m) => {
            try {
              const parsed = JSON.parse(m) as { message?: string };
              return parsed.message ?? m;
            } catch {
              return m;
            }
          })
          .map((t) => stripHtml(String(t)))
          .filter(Boolean);
        if (texts.length) return texts.join('\n');
      } catch {
        // fall through
      }
    }
    if (typeof b.exception === 'string' && b.exception) {
      const text = b.exception.includes(': ') ? b.exception.slice(b.exception.indexOf(': ') + 2) : b.exception;
      return stripHtml(text);
    }
    if (typeof b.message === 'string' && b.message) return stripHtml(b.message);
  }
  if (status === 401 || status === 403) return 'You are not allowed to do this. Please log in again.';
  if (status === 404) return 'Not found on the server. Is the Infracore Mobile app installed on ERPNext?';
  if (status && status >= 500) return `The server had an error (${status}). Please try again later.`;
  return 'Something went wrong. Please try again.';
}

/** Local date as YYYY-MM-DD (not UTC, so late-evening entries keep the right day). */
export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** "2026-12-01" -> "1 Dec 2026" */
export function formatDate(iso?: string | null): string {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-').map((n) => parseInt(n, 10));
  if (!y || !m || !d) return iso;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d} ${months[m - 1]} ${y}`;
}

/** Indian-style grouping: 123456.5 -> "₹1,23,456.50" */
export function formatMoney(value: number | null | undefined, symbol = '₹'): string {
  const n = Number(value || 0);
  const negative = n < 0;
  const [intPart, decPart] = Math.abs(n).toFixed(2).split('.');
  const last3 = intPart.slice(-3);
  const rest = intPart.slice(0, -3);
  const grouped = rest ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${last3}` : last3;
  return `${negative ? '-' : ''}${symbol}${grouped}.${decPart}`;
}

/** Parse a number typed on a phone keypad ("1,200.5" or "1200,5"). Returns NaN when empty or invalid. */
export function parseAmount(text: string): number {
  const t = (text || '').trim().replace(/,(?=\d{3}(\D|$))/g, '').replace(',', '.');
  if (!t) return NaN;
  return /^-?\d*\.?\d+$/.test(t) ? parseFloat(t) : NaN;
}

/** Errors that mean "no network": keep the item in the outbox and retry later. */
export function isNetworkError(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e);
  return /Network request failed|Failed to fetch|timeout|timed out|aborted/i.test(msg);
}
