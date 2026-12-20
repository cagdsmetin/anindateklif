// Telefonun ses tanıma modülünü tarayıcıdaki SpeechRecognition arayüzüne uydurur.

type Olay = { results: { transcript: string }[][] };
export type Modul = {
  requestPermissionsAsync(): Promise<{ granted: boolean }>;
  start(o: Record<string, unknown>): void;
  stop(): void;
  abort(): void;
  addListener(ad: string, f: (e: any) => void): { remove(): void };
};

export function yerelTanima(modul: Modul) {
  return class YerelTanima {
    lang = 'tr-TR'; continuous = false; interimResults = true; maxAlternatives = 1;
    onresult: ((e: Olay) => void) | null = null;
    onerror: ((e: { error: string }) => void) | null = null;
    onend: (() => void) | null = null;
    private abone: { remove(): void }[] = [];
    private bitti = false;
    private basladi = false;

    start() { this.basla().catch(() => this.hata('audio-capture')); }

    private async basla() {
      const izin = await modul.requestPermissionsAsync();
      if (this.bitti) return; // izin penceresi açıkken ekran kapandı
      if (!izin.granted) { this.hata('not-allowed'); return; }
      const parcalar: string[] = [];
      this.abone = [
        modul.addListener('result', (e: { isFinal: boolean; results: { transcript: string }[] }) => {
          const metin = (e.results?.[0]?.transcript || '').trim();
          const hepsi = metin ? [...parcalar, metin] : [...parcalar];
          if (e.isFinal && metin) parcalar.push(metin);
          if (hepsi.length) this.onresult?.({ results: hepsi.map((transcript) => [{ transcript }]) });
        }),
        modul.addListener('error', (e: { error: string }) => this.hata(e.error)),
        modul.addListener('end', () => this.bitir()),
      ];
      this.basladi = true;
      modul.start({ lang: this.lang, continuous: this.continuous, interimResults: this.interimResults, maxAlternatives: this.maxAlternatives });
    }

    private hata(kod: string) {
      if (this.bitti) return;
      this.onerror?.({ error: kod });
      this.bitir();
    }

    private bitir() {
      if (this.bitti) return;
      this.bitti = true;
      // Dinleyiciler modülde ortaktır; kaldırılmazsa sonraki konuşma eski ekrana da yazılır.
      this.abone.forEach((a) => a.remove());
      this.abone = [];
      this.onend?.();
    }

    stop() { if (this.basladi) modul.stop(); else this.bitir(); }
    abort() { if (this.bitti) return; this.onresult = null; if (this.basladi) modul.abort(); this.bitir(); }
  };
}
