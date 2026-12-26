// Giriş yapmadan izin sayfasına gelen kullanıcı, girişten sonra oraya dönsün.
const KEY = 'mcp_req';
const TEKLIF = 'teklif_link';

/** Claude'un verdiği teklif linki girişsiz açıldıysa girişten sonra aynı teklife dönülür (tek kullanımlık). */
export function rememberQuoteLink(yol: string): void {
  try { globalThis.sessionStorage?.setItem(TEKLIF, yol); } catch {}
}
export function takeQuoteLink(): string {
  try { const y = globalThis.sessionStorage?.getItem(TEKLIF) || ''; globalThis.sessionStorage?.removeItem(TEKLIF); return y === '/paket-3b' || /^\/preview\?[\w=&%-]+$/.test(y) ? y : ''; } catch { return ''; }
}

export function rememberMcpRequest(req: string): void {
  try { globalThis.sessionStorage?.setItem(KEY, req); } catch {}
}
export function peekMcpRequest(): string {
  try { return globalThis.sessionStorage?.getItem(KEY) || ''; } catch { return ''; }
}
export function clearMcpRequest(): void {
  try { globalThis.sessionStorage?.removeItem(KEY); } catch {}
}
