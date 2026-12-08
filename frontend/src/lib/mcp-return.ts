// Giriş yapmadan izin sayfasına gelen kullanıcı, girişten sonra oraya dönsün.
const KEY = 'mcp_req';

export function rememberMcpRequest(req: string): void {
  try { globalThis.sessionStorage?.setItem(KEY, req); } catch {}
}
export function peekMcpRequest(): string {
  try { return globalThis.sessionStorage?.getItem(KEY) || ''; } catch { return ''; }
}
export function clearMcpRequest(): void {
  try { globalThis.sessionStorage?.removeItem(KEY); } catch {}
}
