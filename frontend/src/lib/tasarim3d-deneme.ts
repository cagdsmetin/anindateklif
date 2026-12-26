// Üyeliksiz 3B deneme (public/tasarim3d/index.html?dene=1): ziyaretçi üye olunca tasarımını burada devralırız.
// Deneme sayfası kaydı aynı alan adının localStorage'ına yazar; telefon uygulamasında kayıt olmaz.
import { api } from './api';

const KAYIT = 'tasarim3d_deneme';
const SURE = 7 * 86400000;
type Spec = Record<string, unknown>;

let bekleyen: Spec | null = null;

/** Üyeliğe geçmeyi seçmiş ziyaretçinin süresi dolmamış kaydı. */
function kayitOku(): { id?: string | null; spec?: Spec } | null {
  try {
    const k = JSON.parse(globalThis.localStorage?.getItem(KAYIT) || 'null');
    if (!k?.uyelik || (!k.spec && !k.id)) return null;
    if (Date.now() - (k.zaman || 0) <= SURE) return k;
    globalThis.localStorage.removeItem(KAYIT);
  } catch {}
  return null;
}
/** Başka sitedeki (SkyArt) denemeden gelen: o sayfanın deposu burada görünmez, tasarım adresteki kodla gelir. */
export function denemeyiAdrestenAl() {
  try {
    const id = new URLSearchParams(globalThis.location?.search || '').get('deneme') || '';
    if (/^[A-Za-z0-9_-]{8,40}$/.test(id)) globalThis.localStorage?.setItem(KAYIT, JSON.stringify({ id, uyelik: true, zaman: Date.now() }));
  } catch {}
}
export const denemeBekliyor = () => !!kayitOku();

/** Denemeyi hesaba alır. Tasarım ekranı açılacaksa true döner. */
export async function denemeyiDevral(companyId: string): Promise<boolean> {
  const k = kayitOku();
  if (!k) return false;
  const depo = globalThis.localStorage;
  try {
    const id = k.id || (await api.tasarim3dDeneme(k.spec!)).id;
    bekleyen = (await api.tasarim3dDenemeAl(id, companyId)).spec;
    depo.removeItem(KAYIT);
    return true;
  } catch (e: any) {
    if (e?.status === 404) depo.removeItem(KAYIT); // süresi dolmuş; bağlantı hatasında kayıt durur, sonraki girişte denenir
    return false;
  }
}

/** Devralınan tasarım (tek kullanımlık). */
export function bekleyenDenemeyiAl(): Spec | null {
  const s = bekleyen;
  bekleyen = null;
  return s;
}
