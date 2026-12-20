// Kullanıcı hareketini (kaydırma, dokunma) zemindeki figürün veri akışına taşır.
type Dinleyen = (guc: number) => void;
const dinleyenler = new Set<Dinleyen>();

export function nabiz(guc: number) {
  dinleyenler.forEach((d) => d(guc));
}

export function nabizDinle(d: Dinleyen) {
  dinleyenler.add(d);
  return () => { dinleyenler.delete(d); };
}
