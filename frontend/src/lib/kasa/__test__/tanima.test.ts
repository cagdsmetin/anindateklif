// Çalıştırma: npx tsx --test src/lib/kasa/__test__/tanima.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { yerelTanima } from '../../tanima-yerel';

function kur(granted = true) {
  const l: { ad: string; f: (e: any) => void }[] = [], cagri: string[] = [];
  const modul = {
    requestPermissionsAsync: async () => ({ granted }), start: () => { cagri.push('start'); }, stop: () => { cagri.push('stop'); }, abort: () => { cagri.push('abort'); },
    addListener: (ad: string, f: (e: any) => void) => { const x = { ad, f }; l.push(x); return { remove: () => { l.splice(l.indexOf(x), 1); } }; },
  };
  return { T: yerelTanima(modul), l, cagri, yay: (ad: string, e: any = {}) => [...l].filter((x) => x.ad === ad).forEach((x) => x.f(e)) };
}
const bekle = () => new Promise((r) => setTimeout(r, 0));
const soz = (transcript: string, isFinal = false) => ({ isFinal, results: [{ transcript }] });
const baslat = async (k: ReturnType<typeof kur>) => {
  const t = new k.T(), o: string[] = [];
  t.onresult = (e) => o.push(e.results.map((x) => x[0].transcript).join(' ')); t.onerror = (e) => o.push(`hata:${e.error}`); t.onend = () => o.push('bitti');
  t.start(); await bekle(); k.yay('start');
  return { t, o };
};

test('ara sonuç, kesin sonuç, bitiş; dinleyici kalmaz', async () => {
  const k = kur(), { o } = await baslat(k);
  k.yay('result', soz('ahmetten')); k.yay('result', soz('ahmetten 5 bin aldım', true)); k.yay('end');
  assert.deepEqual(o, ['ahmetten', 'ahmetten 5 bin aldım', 'bitti']); assert.equal(k.l.length, 0);
});
test('uzun konuşmada önceki bölümler korunur', async () => {
  const k = kur(), { o } = await baslat(k);
  k.yay('result', soz('birinci', true)); k.yay('result', soz('ikinci'));
  assert.equal(o.at(-1), 'birinci ikinci');
});
test('izin yoksa dinleme başlamaz', async () => {
  const k = kur(false), { o } = await baslat(k);
  assert.deepEqual(o, ['hata:not-allowed', 'bitti']); assert.deepEqual(k.cagri, []);
});
test('hata sonrası bitiş bir kez', async () => {
  const k = kur(), { o } = await baslat(k);
  k.yay('error', { error: 'no-speech' }); k.yay('end');
  assert.deepEqual(o, ['hata:no-speech', 'bitti']);
});
test('iptalde sonuç gelmez, ikinci konuşma birincisine yazılmaz', async () => {
  const k = kur(), a = await baslat(k);
  a.t.abort(); const b = await baslat(k);
  k.yay('result', soz('kira', true));
  assert.deepEqual(a.o, ['bitti']); assert.deepEqual(b.o, ['kira']);
});
test('izin beklerken kapanırsa dinleme açılmaz', async () => {
  const k = kur(), t = new k.T(); t.start(); t.abort(); await bekle();
  assert.deepEqual(k.cagri, []);
});
test('iPhone aynı cümleyi iki kez kesin bildirirse söz iki kez yazılmaz', async () => {
  const k = kur(), { o } = await baslat(k);
  k.yay('result', soz('Ahmet\'ten 5 bin', true)); k.yay('result', soz('Ahmet\'ten 5 bin aldım', true)); k.yay('result', soz('Ahmet\'ten 5 bin aldım.', true)); k.yay('result', { isFinal: true, results: [] }); k.yay('end');
  assert.equal(o.at(-2), "Ahmet'ten 5 bin aldım."); assert.equal(o.at(-1), 'bitti');
});
test('önceki konuşmanın geciken iptali ve bitişi yenisini kapatmaz', async () => {
  const k = kur(), t = new k.T(), o: string[] = []; t.onend = () => o.push('bitti'); t.onerror = (e) => o.push(e.error);
  t.start(); await bekle(); k.yay('error', { error: 'aborted' }); k.yay('end');
  assert.deepEqual(o, []);
});
test('hiç söz duyulmazsa kullanıcıya söylenir', async () => {
  const k = kur(), { o } = await baslat(k); k.yay('end');
  assert.deepEqual(o, ['hata:no-speech', 'bitti']);
});
