import React, { useCallback, useRef, useState } from 'react';
import { IOS_STORE_MODE } from '@/src/lib/storePolicy';
import {
  Image,
  Linking,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SITE_URL } from '@/src/lib/site';
import SahneVideo, { type SahneVideoRef } from '@/src/components/landing/SahneVideo';
import { authTheme, authRadius, authSpacing } from '@/src/lib/auth-theme';
import { BrandLogo } from '@/src/components/BrandLogo';
import { LanguageFlagSwitcher } from '@/src/components/LanguageFlagSwitcher';
import BlackHoleBackground from '@/src/components/BlackHoleBackground';
import LandingAsistan from '@/src/components/asistan-figur/LandingAsistan';
import FigurArka from '@/src/components/asistan-figur/FigurArka';
import { useLanguage, type Lang } from '@/src/lib/i18n';
import { BorderBeam, MotionScrollView, Reveal as TemelReveal, themedStyles } from '@/src/components/motion';
import { theme } from '@/src/lib/theme';

// Anında Teklif'in web'deki gerçek tanıtım (landing) sayfası -- daha önce
// giriş yapmamış her ziyaretçi doğrudan register/splash'e düşüyordu, "bu
// uygulama nedir, ne işe yarar, avantajları neler" diye anlatan hiçbir sayfa
// yoktu, ve masaüstünde tek sütun/dar mobil düzeni "mobil uygulama gibi"
// görünüyordu (geliştirici arkadaş + kullanıcı geri bildirimi). Bu sürümde:
// masaüstünde hero iki sütuna bölündü (metin + gerçek teklif PDF'ine
// gönderme yapan bir "belge kartı" görseli -- ürünün ne ürettiğini
// resmediyor), yeni bir "Nasıl Çalışır" adım adım akışı eklendi, tip
// ölçeği büyütüldü. Marka renkleri (lacivert/mavi/altın) bilinçli olarak
// korundu -- bunlar zaten uygulamanın kendi kimliği (bkz. auth-theme.ts),
// register/login/splash ile aynı kimlikte kalması gerekiyordu.
const SEO_LINKS_TR: [string, string][] = [
  ['/nedir.html', 'landing.s072'],
  ['/neden-anindateklif.html', 'landing.s073'],
  ['/3b-tasarim.html', 'landing.s074'],
  ['/fiyatlar.html', 'landing.s049'],
  ['/rehber.html', 'landing.s050'],
  ['/blog.html', 'landing.s088'],
  ['/sss.html', 'landing.s051'],
];
// Yabancı dilde menü o dilin sayfalarına gider (İtalyanca site sayfası yok, İngilizcesi açılır).
const SEO_LINKS_EN: [string, string][] = [
  ['/en.html', 'landing.s072'],
  ['/en/3d-designer.html', 'landing.s074'],
  ['/en/pricing.html', 'landing.s049'],
  ['/en/blog.html', 'landing.s050'],
];
const SEO_LINKS: Record<Lang, [string, string][]> = {
  tr: SEO_LINKS_TR,
  en: SEO_LINKS_EN,
  it: SEO_LINKS_EN,
  de: [
    ['/de.html', 'landing.s072'],
    ['/de/3d-planer.html', 'landing.s074'],
    ['/de/preise.html', 'landing.s049'],
    ['/de/blog.html', 'landing.s050'],
  ],
};

// Üyeliksiz 3B deneme: yer → ölçü → sistem; ekleme yapmak isteyen üyeliğe geçer.
const deneUrl = (lang: string) => `/tasarim3d/index.html?dene=1${lang === 'tr' ? '' : `&dil=${lang}`}`;
const openStatic = (path: string) => {
  if (Platform.OS === 'web') window.location.assign(path);
  else Linking.openURL(SITE_URL + path);
};

// Uygulamada görseller siteden gelir.
const VARLIK = Platform.OS === 'web' ? '' : SITE_URL;

function useIsDesktop() {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= 960;
}

// Eşit boylu kart dizileri yalnız masaüstü web'de var; telefonda doldurma yerleşimi bozuyor (bkz. Reveal `grow`).
const Reveal = (p: React.ComponentProps<typeof TemelReveal>) => <TemelReveal grow={Platform.OS === 'web'} {...p} />;

type Feature = { icon: keyof typeof Ionicons.glyphMap; title: string; desc: string };
type Advantage = { icon: keyof typeof Ionicons.glyphMap; title: string; desc: string };
type Step = { icon: keyof typeof Ionicons.glyphMap; title: string; desc: string };

// Girişteki 3B sahne: kendi 3B motorumuzdan çekilmiş 16 sn'lik döngü (çizim ->
// gerçek ürün -> tavan ve sürme açılır -> giyotin ve zip iner -> ışık yanar). Canlı 3B yerine video:
// ilk açılışta yüzlerce KB'lık motor yüklenmesin. Adım düğmeleri videoyu o ana sarar.
const SAHNE_ADIM: [string, number, number][] = [
  ['landing.s075', 0, 3],
  ['landing.s076', 3, 5],
  ['landing.s082', 5, 7],
  ['landing.s083', 7, 9],
  ['landing.s077', 9, 11],
  ['landing.s078', 11, 99],
];

function Hero3D() {
  const { t, lang } = useLanguage();
  const sahne = useRef<SahneVideoRef>(null);
  const [adim, setAdim] = useState(0);
  const izle = useCallback((sn: number) => setAdim(SAHNE_ADIM.findIndex(([, bas, son]) => sn >= bas && sn < son)), []);

  return (
    <View style={m.wrap} testID="landing-hero-3d">
      <View style={m.sahne}>
        <SahneVideo ref={sahne} onZaman={izle} etiket={t('landing.s079')} />
        <View style={m.etiket} pointerEvents="none">
          <Ionicons name="checkmark-circle" size={18} color="#22C55E" />
          <View>
            <Text style={m.etiketUst}>{t('landing.s079')}</Text>
            <Text style={m.etiketAlt}>{t('landing.s080')}</Text>
          </View>
        </View>
      </View>
      <View style={m.adimlar}>
        {SAHNE_ADIM.map(([key, sn], i) => (
          <TouchableOpacity key={key} style={[m.adim, i === adim && m.adimAcik]} onPress={() => sahne.current?.sar(sn)} activeOpacity={0.85} testID={`landing-3d-step-${i}`}>
            <Text style={[m.adimYazi, i === adim && m.adimYaziAcik]}>{t(key)}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {!IOS_STORE_MODE && (
        <TouchableOpacity style={m.dene} onPress={() => openStatic(deneUrl(lang))} activeOpacity={0.85} testID="landing-hero-3d-try">
          <Ionicons name="cube-outline" size={17} color="#fff" />
          <Text style={m.deneYazi}>{t('landing.s081')}</Text>
          <Ionicons name="arrow-forward" size={15} color="#fff" />
        </TouchableOpacity>
      )}
    </View>
  );
}

const AI_SECTION_ID = 'yapay-zeka';

function scrollToAi() {
  if (Platform.OS === 'web') document.getElementById(AI_SECTION_ID)?.scrollIntoView({ behavior: 'smooth' });
}

// Yapay zekâ bağlantısının (MCP) tanıtımı: örnek sohbet + 3 adım.
function AiConnectSection({ isDesktop, onStart }: { isDesktop: boolean; onStart: () => void }) {
  const { t } = useLanguage();
  const steps = [
    [t('landing.s056'), t('landing.s057')],
    [t('landing.s058'), t('landing.s059')],
    [t('landing.s060'), t('landing.s061')],
  ];
  return (
    <View style={s.section} nativeID={AI_SECTION_ID} testID="landing-ai">
      <Reveal variant="up" distance={18}>
        <Text style={s.eyebrow}>{t('landing.s053')}</Text>
        <Text style={s.sectionTitle}>{t('landing.s054')}</Text>
        <Text style={s.aiLead}>{t('landing.s055')}</Text>
      </Reveal>
      <Reveal variant="scale">
        <BorderBeam radius={22} width={1.5} background={authTheme.card} baseBorder={authTheme.cardBorder}>
          <View style={[s.aiBox, isDesktop && s.aiBoxDesktop]}>
            <View style={[s.aiChat, isDesktop && { flex: 1 }]}>
              <View style={s.aiChips}>
                {['Claude', 'ChatGPT', t('landing.s062')].map((name) => (
                  <Text key={name} style={s.aiChip}>{name}</Text>
                ))}
              </View>
              <LandingAsistan isDesktop={isDesktop} />
            </View>
            <View style={[s.aiSteps, isDesktop && { flex: 1 }]}>
              {steps.map(([title, desc], i) => (
                <View key={title} style={s.aiStepRow}>
                  <View style={s.aiStepNum}><Text style={s.aiStepNumText}>{i + 1}</Text></View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.cardTitle}>{title}</Text>
                    <Text style={s.cardDesc}>{desc}</Text>
                  </View>
                </View>
              ))}
              <TouchableOpacity style={[s.primaryCta, s.aiCta]} onPress={onStart} activeOpacity={0.9} testID="landing-ai-cta">
                <Text style={s.primaryCtaText}>{t(IOS_STORE_MODE ? 'landing.s009' : 'landing.s008')}</Text>
                <Ionicons name="arrow-forward" size={18} color="#fff" style={{ marginLeft: 8 }} />
              </TouchableOpacity>
            </View>
          </View>
        </BorderBeam>
      </Reveal>
      {!IOS_STORE_MODE && <Text style={s.aiNote}>{t('landing.s066')}</Text>}
    </View>
  );
}

export default function LandingScreen() {
  const { t, lang } = useLanguage();
  const router = useRouter();
  const isDesktop = useIsDesktop();
  // Çok dar telefonda üst menüdeki ikinci düğme sığmıyor; aynısı hemen altta var.
  const dar = useWindowDimensions().width < 360;

  const goLogin = () => router.push('/login');
  // App Store 3.1.1: iPhone'da kayıt, fiyat, ek paket ve siteye giden bağlantı gösterilmez;
  // aynı tanıtım sayfasının düğmeleri girişe gider.
  const goStart = IOS_STORE_MODE ? goLogin : () => router.push('/register');
  const startLabel = t(IOS_STORE_MODE ? 'landing.s009' : 'landing.s008');

  const steps: Step[] = [
    { icon: 'list-outline', title: t('landing.s043'), desc: t('landing.s044') },
    { icon: 'document-text-outline', title: t('landing.s045'), desc: t('landing.s046') },
    { icon: 'logo-whatsapp', title: t('landing.s047'), desc: t('landing.s048') },
  ];

  const features: Feature[] = [
    { icon: 'document-text-outline', title: t('landing.s013'), desc: t('landing.s014') },
    { icon: 'logo-whatsapp', title: t('landing.s015'), desc: t('landing.s016') },
    { icon: 'people-outline', title: t('landing.s017'), desc: t('landing.s018') },
    { icon: 'wallet-outline', title: t('landing.s019'), desc: t('landing.s020') },
    { icon: 'people-circle-outline', title: t('landing.s021'), desc: t('landing.s022') },
    { icon: 'construct-outline', title: t('landing.s023'), desc: t('landing.s024') },
  ];

  const advantages: Advantage[] = [
    { icon: 'time-outline', title: t('landing.s027'), desc: t('landing.s028') },
    { icon: 'ribbon-outline', title: t('landing.s029'), desc: t('landing.s030') },
    { icon: 'globe-outline', title: t('landing.s031'), desc: t('landing.s032') },
    { icon: 'language-outline', title: t('landing.s033'), desc: t('landing.s034') },
  ];

  const year = new Date().getFullYear();

  return (
    <SafeAreaView style={s.container} edges={['top', 'bottom']}>
      {/* Dönen noktalar: sayfanın arkasında sabit durur, tüm bölümlerde görünür. */}
      <View style={s.canvasWrap} pointerEvents="none">
        <BlackHoleBackground centerX={isDesktop ? 0.62 : 0.5} spread={1.4} fill />
      </View>
      <MotionScrollView contentMaxWidth={1240} showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
        <View style={[s.page, isDesktop && s.pageDesktop]}>
          {/* NAV */}
          <View style={s.nav}>
            <View style={s.brandRow}>
              <BrandLogo size={30} />
              <Text style={s.brand}>
                {t('landing.s001')}
                <Text style={s.brandAccent}> {t('landing.s002')}</Text>
              </Text>
            </View>
            <View style={s.navActions}>
              <LanguageFlagSwitcher />
              {!IOS_STORE_MODE && (
                <TouchableOpacity onPress={goLogin} hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }} testID="landing-login">
                  <Text style={s.navLogin}>{t('landing.s003')}</Text>
                </TouchableOpacity>
              )}
              {(IOS_STORE_MODE || !dar) && (
                <TouchableOpacity style={s.navCta} onPress={goStart} activeOpacity={0.9} testID="landing-nav-cta">
                  <Text style={s.navCtaText}>{t(IOS_STORE_MODE ? 'landing.s003' : 'landing.s004')}</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {Platform.OS === 'web' && (
            <View style={s.quickLinks}>
              {SEO_LINKS[lang].slice(0, lang === 'tr' ? 3 : 2).map(([href, key]) => (
                <Text key={href} style={s.quickLink} {...({ href } as any)}>{t(key)}</Text>
              ))}
              <Text style={s.quickLink} {...({ href: SEO_LINKS[lang].find(([, k]) => k === 'landing.s049')![0] } as any)}>{t('landing.s049')}</Text>
            </View>
          )}

          {/* HERO */}
          <View style={[s.hero, isDesktop && s.heroDesktopRow]}>
            <View style={[s.heroCol, isDesktop && s.heroColDesktop]}>
              <Reveal variant="scale" delay={60}>
                <TouchableOpacity style={s.badge} onPress={scrollToAi} activeOpacity={0.8} testID="landing-ai-badge">
                  <Ionicons name="sparkles" size={13} color={authTheme.gold} />
                  <Text style={s.badgeText}>{t('landing.s052')}</Text>
                  <Ionicons name="arrow-down" size={13} color={authTheme.gold} />
                </TouchableOpacity>
              </Reveal>
              <Reveal variant="up" delay={140} distance={26}>
                <Text style={[s.heroTitle, isDesktop && s.heroTitleDesktop, !isDesktop && { textAlign: 'center' }]}>
                  {t('landing.s006')}
                </Text>
              </Reveal>
              <Reveal variant="up" delay={240} distance={22}>
                <Text style={[s.heroSubtitle, isDesktop && s.heroSubtitleDesktop, !isDesktop && { textAlign: 'center' }]}>
                  {t('landing.s007')}
                </Text>
              </Reveal>
              <View style={[s.heroActions, !isDesktop && { justifyContent: 'center' }]}>
                <TouchableOpacity style={s.primaryCta} onPress={goStart} activeOpacity={0.9} testID="landing-hero-cta">
                  <Text style={s.primaryCtaText}>{startLabel}</Text>
                  <Ionicons name="arrow-forward" size={18} color="#fff" style={{ marginLeft: 8 }} />
                </TouchableOpacity>
                {/* Giriş üst menüde; web'de ikinci düğme üyeliksiz denemeye gider. */}
                {!IOS_STORE_MODE && (
                  <TouchableOpacity style={s.secondaryCta} onPress={Platform.OS === 'web' ? () => openStatic(deneUrl(lang)) : goLogin} activeOpacity={0.85} testID="landing-hero-try">
                    <Text style={s.secondaryCtaText}>{t(Platform.OS === 'web' ? 'landing.s081' : 'landing.s009')}</Text>
                  </TouchableOpacity>
                )}
              </View>
              {!IOS_STORE_MODE && (
                <View style={[s.trustRow, !isDesktop && { justifyContent: 'center' }]}>
                  <Ionicons name="lock-closed" size={12} color={authTheme.textMuted} />
                  <Text style={s.trustText}>{t('landing.s010')}</Text>
                </View>
              )}
            </View>
            <View style={[s.heroSahne, isDesktop && s.heroSahneDesktop]}>
              <Hero3D />
            </View>
          </View>

          <Reveal variant="up" distance={22}>
            <View style={[s.showcase, isDesktop && s.showcaseDesktop]} testID="landing-3d-showcase">
              <View style={[s.showcaseText, isDesktop && { flex: 1 }]}>
                <Text style={[s.eyebrow, s.leftAlign]}>{t('landing.s067')}</Text>
                <Text style={[s.sectionTitle, s.leftAlign]}>{t('landing.s068')}</Text>
                <Text style={[s.cardDesc, s.leftAlign]}>{t('landing.s069')}</Text>
                {!IOS_STORE_MODE && (
                  <View style={s.showcaseActions}>
                    <TouchableOpacity style={s.primaryCta} onPress={() => openStatic('/3b-tasarim.html')} activeOpacity={0.9} testID="landing-3d-cta">
                      <Text style={s.primaryCtaText}>{t('landing.s070')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={s.secondaryCta} onPress={() => openStatic(deneUrl(lang))} activeOpacity={0.85}>
                      <Text style={s.secondaryCtaText}>{t('landing.s071')}</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
              <TouchableOpacity style={[s.showcaseImgWrap, isDesktop && { flex: 1.2 }]} onPress={() => openStatic('/3b-tasarim.html')} disabled={IOS_STORE_MODE} activeOpacity={0.9}>
                <Image source={{ uri: `${VARLIK}/gorsel/3b-bioklimatik.jpg` }} style={s.showcaseImg} resizeMode="cover" accessibilityLabel="3D" />
              </TouchableOpacity>
            </View>
          </Reveal>

          <AiConnectSection isDesktop={isDesktop} onStart={goStart} />

          {/* HOW IT WORKS */}
          <View style={s.section}>
            <Reveal variant="up" distance={18}>
              <Text style={s.eyebrow}>{t('landing.s041')}</Text>
              <Text style={s.sectionTitle}>{t('landing.s042')}</Text>
            </Reveal>
            <View style={[s.stepsRow, isDesktop && s.stepsRowDesktop]}>
              {steps.map((st, i) => (
                <React.Fragment key={i}>
                  <Reveal variant="tilt" index={i} style={isDesktop ? { flex: 1 } : undefined}>
                  <View style={[s.stepCard, isDesktop && s.stepCardDesktop]}>
                    <View style={s.stepNumWrap}>
                      <Text style={s.stepNum}>{i + 1}</Text>
                    </View>
                    <View style={s.stepIconWrap}>
                      <Ionicons name={st.icon} size={20} color={authTheme.primary} />
                    </View>
                    <Text style={s.cardTitle}>{st.title}</Text>
                    <Text style={s.cardDesc}>{st.desc}</Text>
                  </View>
                  </Reveal>
                  {isDesktop && i < steps.length - 1 && (
                    <View style={s.stepConnector}>
                      <Ionicons name="arrow-forward" size={16} color={authTheme.cardBorder} />
                    </View>
                  )}
                </React.Fragment>
              ))}
            </View>
          </View>

          {/* FEATURES */}
          <View style={s.section}>
            <Reveal variant="up" distance={18}>
              <Text style={s.eyebrow}>{t('landing.s011')}</Text>
              <Text style={s.sectionTitle}>{t('landing.s012')}</Text>
            </Reveal>
            <View style={[s.grid, isDesktop && s.gridDesktop]}>
              {features.map((f, i) => (
                <Reveal key={i} index={i} variant="tilt" style={isDesktop ? { width: '31.5%' } : undefined}>
                <View style={[s.card, isDesktop && { width: '100%' }]}>
                  <View style={s.cardIconWrap}>
                    <Ionicons name={f.icon} size={22} color={authTheme.primary} />
                  </View>
                  <Text style={s.cardTitle}>{f.title}</Text>
                  <Text style={s.cardDesc}>{f.desc}</Text>
                </View>
                </Reveal>
              ))}
            </View>
          </View>

          {/* ADVANTAGES */}
          <View style={s.section}>
            <Reveal variant="up" distance={18}>
              <Text style={s.eyebrow}>{t('landing.s025')}</Text>
              <Text style={s.sectionTitle}>{t('landing.s026')}</Text>
            </Reveal>
            <View style={[s.grid, isDesktop && s.gridDesktop2]}>
              {advantages.map((a, i) => (
                <Reveal key={i} variant={i % 2 === 0 ? 'left' : 'right'} distance={26} style={isDesktop ? { width: '48.5%' } : undefined}>
                <View style={[s.advRow, isDesktop && { width: '100%' }]}>
                  <View style={s.advIconWrap}>
                    <Ionicons name={a.icon} size={20} color={authTheme.gold} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.advTitle}>{a.title}</Text>
                    <Text style={s.advDesc}>{a.desc}</Text>
                  </View>
                </View>
                </Reveal>
              ))}
            </View>
          </View>

          {/* FINAL CTA */}
          <Reveal variant="scale">
          <BorderBeam radius={22} width={1.5} background={authTheme.card} baseBorder={authTheme.cardBorder} style={{ marginTop: 40 }}>
          <View style={[s.finalCta, isDesktop && s.finalCtaDesktop, { marginTop: 0 }]}>
            <FigurArka height={isDesktop ? 400 : 270} style={isDesktop ? s.finalFigurDesktop : s.finalFigur} />
            <Text style={[s.finalTitle, isDesktop && s.finalTitleDesktop]}>{t(IOS_STORE_MODE ? 'landing.s006' : 'landing.s035')}</Text>
            {IOS_STORE_MODE ? <View style={{ height: 20 }} /> : <Text style={[s.finalSubtitle, isDesktop && s.finalSubtitleDesktop]}>{t('landing.s036')}</Text>}
            <TouchableOpacity style={s.finalBtn} onPress={goStart} activeOpacity={0.9} testID="landing-final-cta">
              <Text style={s.finalBtnText}>{t(IOS_STORE_MODE ? 'landing.s009' : 'landing.s037')}</Text>
              <Ionicons name="arrow-forward" size={18} color={authTheme.primary} style={{ marginLeft: 8 }} />
            </TouchableOpacity>
          </View>
          </BorderBeam>
          </Reveal>

          {/* FOOTER */}
          <View style={[s.footer, isDesktop && s.footerDesktop]}>
            <Text style={s.footerText}>© {year} {t('landing.s038')}</Text>
            <View style={s.footerLinks}>
              {/* Statik tanıtım/rehber sayfaları (public/*.html, scripts/seo/uret.py) --
                  gerçek <a> bağlantısı olsun ki arama motorları JS çizdikten sonra da bulsun. */}
              {Platform.OS === 'web' && SEO_LINKS[lang].map(([href, key]) => (
                <Text key={href} style={s.footerLink} {...({ href } as any)}>{t(key)}</Text>
              ))}
              <TouchableOpacity onPress={() => router.push('/privacy')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Text style={s.footerLink}>{t('landing.s039')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => Linking.openURL('mailto:ncagdasm@gmail.com?subject=An%C4%B1nda%20Teklif')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={s.footerLink}>{t('landing.s040')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </MotionScrollView>
    </SafeAreaView>
  );
}

// 3B giriş sahnesinin stilleri.
const m = themedStyles(() => StyleSheet.create({
  wrap: { width: '100%', alignItems: 'center' },
  sahne: { width: '100%', aspectRatio: 960 / 800 },
  etiket: {
    position: 'absolute', top: '7%', right: '4%',
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: authTheme.bgSoft, borderColor: authTheme.cardBorder, borderWidth: 1,
    borderRadius: authRadius.md, paddingVertical: 9, paddingHorizontal: 13,
    ...Platform.select({ web: { boxShadow: '0 14px 30px rgba(0,0,0,0.45)' } as any }),
  },
  etiketUst: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  etiketAlt: { color: authTheme.textSoft, fontSize: 11.5, fontWeight: '600', marginTop: 1 },
  adimlar: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 4 },
  adim: {
    backgroundColor: authTheme.bgSoft, borderColor: authTheme.cardBorder, borderWidth: 1,
    borderRadius: authRadius.pill, minHeight: 40, paddingHorizontal: 15, justifyContent: 'center',
  },
  adimAcik: { backgroundColor: authTheme.primaryBg, borderColor: authTheme.primaryBg },
  adimYazi: { color: authTheme.textSoft, fontSize: 13, fontWeight: '700' },
  adimYaziAcik: { color: '#FFFFFF' },
  dene: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 14, marginTop: 8 },
  deneYazi: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '800' },
}));

const s = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: authTheme.bg },
  scroll: { flexGrow: 1 },
  page: { paddingHorizontal: 20, paddingTop: authSpacing.md, paddingBottom: 40 },
  pageDesktop: { paddingHorizontal: 48, maxWidth: 1240, width: '100%', alignSelf: 'center' },

  // NAV
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
    paddingVertical: 14,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brand: { color: '#FFFFFF', fontSize: 18, fontWeight: '900', letterSpacing: 0.3 },
  brandAccent: { color: authTheme.primary, fontSize: 18, fontWeight: '900', letterSpacing: 0.3 },
  navActions: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  navLogin: { color: authTheme.textSoft, fontSize: 14, fontWeight: '700' },
  navCta: {
    backgroundColor: authTheme.primaryBg,
    borderRadius: authRadius.pill,
    paddingVertical: 9,
    paddingHorizontal: 16,
  },
  navCtaText: { color: '#fff', fontSize: 13.5, fontWeight: '800' },

  // HERO
  hero: {
    alignItems: 'center',
    paddingTop: 36,
    paddingBottom: 40,
    position: 'relative',
  },
  // BlackHoleBackground yalnız web'de çizer; kaydırılan içeriğin arkasında sabit durur.
  canvasWrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  heroDesktopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 56,
    paddingBottom: 56,
    gap: 40,
  },
  heroCol: { alignItems: 'center', width: '100%' },
  heroColDesktop: { alignItems: 'flex-start', width: '45%' },
  heroSahne: { width: '100%', maxWidth: 560, marginTop: 28 },
  heroSahneDesktop: { width: '52%', maxWidth: 640, marginTop: 0 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(212,175,55,0.12)',
    borderColor: 'rgba(212,175,55,0.35)',
    borderWidth: 1,
    borderRadius: authRadius.pill,
    paddingVertical: 6,
    paddingHorizontal: 14,
    marginBottom: 18,
  },
  badgeText: { color: authTheme.goldLight, fontSize: 12, fontWeight: '700' },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '900',
    lineHeight: 38,
    maxWidth: 640,
  },
  heroTitleDesktop: { fontSize: 48, lineHeight: 56, maxWidth: 620, textAlign: 'left', letterSpacing: -0.5 },
  heroSubtitle: {
    color: authTheme.textMuted,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 16,
    maxWidth: 520,
  },
  heroSubtitleDesktop: { fontSize: 17, lineHeight: 27, maxWidth: 540, textAlign: 'left' },
  heroActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 28,
  },
  primaryCta: {
    backgroundColor: authTheme.primaryBg,
    borderRadius: authRadius.xl,
    paddingVertical: 15,
    paddingHorizontal: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: { shadowColor: authTheme.primary, shadowOpacity: 0.4, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } },
      android: { elevation: 6 },
      web: { boxShadow: '0 12px 28px rgba(59,130,246,0.35)' } as any,
    }),
  },
  primaryCtaText: { color: '#fff', fontSize: 15.5, fontWeight: '800' },
  secondaryCta: {
    borderRadius: authRadius.xl,
    paddingVertical: 15,
    paddingHorizontal: 26,
    borderWidth: 1.5,
    borderColor: authTheme.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryCtaText: { color: authTheme.textSoft, fontSize: 15.5, fontWeight: '700' },
  trustRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 20 },
  trustText: { color: authTheme.textMuted, fontSize: 12 },

  // SECTIONS
  section: { marginTop: 36 },
  eyebrow: {
    color: authTheme.primary,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    textAlign: 'center',
  },
  sectionTitle: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '900',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 24,
  },

  // YAPAY ZEKÂ BAĞLANTISI
  aiLead: {
    color: authTheme.textMuted, fontSize: 14.5, lineHeight: 22, textAlign: 'center',
    maxWidth: 640, alignSelf: 'center', marginTop: -12, marginBottom: 24,
  },
  aiBox: { padding: 18, gap: 24 },
  aiBoxDesktop: { flexDirection: 'row', padding: 32, gap: 40, alignItems: 'center' },
  aiChat: { gap: 12 },
  aiChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  aiChip: {
    color: authTheme.textSoft, fontSize: 12, fontWeight: '800', borderWidth: 1, borderColor: authTheme.cardBorder,
    borderRadius: authRadius.pill, paddingVertical: 5, paddingHorizontal: 12, overflow: 'hidden',
  },
  aiSteps: { gap: 16 },
  aiStepRow: { flexDirection: 'row', gap: 12 },
  aiStepNum: {
    width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(59,130,246,0.14)',
    alignItems: 'center', justifyContent: 'center',
  },
  aiStepNumText: { color: authTheme.primary, fontSize: 13, fontWeight: '900' },
  aiCta: { alignSelf: 'flex-start', marginTop: 4 },
  aiNote: { color: authTheme.textMuted, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 14 },

  // HOW IT WORKS
  stepsRow: { gap: 14 },
  stepsRowDesktop: { flexDirection: 'row', alignItems: 'stretch', gap: 0 },
  stepCard: {
    backgroundColor: authTheme.card,
    borderColor: authTheme.cardBorder,
    borderWidth: 1,
    borderRadius: authRadius.lg,
    padding: 18,
    position: 'relative',
  },
  stepCardDesktop: { flex: 1 },
  stepConnector: { alignItems: 'center', justifyContent: 'center', width: 36 },
  stepNumWrap: {
    position: 'absolute', top: 14, right: 14,
  },
  stepNum: { color: authTheme.textMuted, fontSize: 12, fontWeight: '900' },
  stepIconWrap: {
    width: 42, height: 42, borderRadius: 12,
    backgroundColor: 'rgba(59,130,246,0.12)',
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },

  // FEATURES GRID
  grid: { gap: 14 },
  gridDesktop: { flexDirection: 'row', flexWrap: 'wrap', gap: 18 },
  card: {
    backgroundColor: authTheme.card,
    borderColor: authTheme.cardBorder,
    borderWidth: 1,
    borderRadius: authRadius.lg,
    padding: 18,
  },
  cardDesktop: { width: '31.5%' },
  cardIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(59,130,246,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  cardTitle: { color: authTheme.text, fontSize: 15.5, fontWeight: '800', marginBottom: 6 },
  cardDesc: { color: authTheme.textMuted, fontSize: 13, lineHeight: 19 },

  // ADVANTAGES GRID
  gridDesktop2: { flexDirection: 'row', flexWrap: 'wrap', gap: 18 },
  advRow: {
    flexDirection: 'row',
    gap: 14,
    backgroundColor: authTheme.bgSoft,
    borderColor: authTheme.line,
    borderWidth: 1,
    borderRadius: authRadius.lg,
    padding: 16,
  },
  advRowDesktop: { width: '48.5%' },
  advIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(212,175,55,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  advTitle: { color: authTheme.text, fontSize: 14.5, fontWeight: '800', marginBottom: 4 },
  advDesc: { color: authTheme.textMuted, fontSize: 12.5, lineHeight: 18 },

  // FINAL CTA
  finalCta: {
    marginTop: 40,
    backgroundColor: authTheme.card,
    borderColor: authTheme.cardBorder,
    borderWidth: 1,
    borderRadius: authRadius.xl,
    padding: 28,
    alignItems: 'center',
  },
  // Masaüstünde yazı solda, figür sağda; telefonda figür üstte, yazı göğsün altında.
  finalCtaDesktop: { paddingVertical: 44, paddingLeft: 56, paddingRight: '46%', height: 400, flexShrink: 0, alignItems: 'flex-start', justifyContent: 'center', overflow: 'hidden' },
  finalFigur: { alignSelf: 'stretch', marginTop: -16, marginBottom: -8 },
  finalFigurDesktop: { position: 'absolute', right: 0, top: 0, width: '46%' },
  finalTitleDesktop: { fontWeight: '900', fontSize: 34, lineHeight: 42, textAlign: 'left' },
  finalTitle: { color: '#fff', fontSize: 21, fontWeight: '900', textAlign: 'center' },
  finalSubtitle: { color: authTheme.textMuted, fontSize: 13.5, textAlign: 'center', marginTop: 8, marginBottom: 20 },
  finalSubtitleDesktop: { fontSize: 16, textAlign: 'left', marginTop: 12 },
  finalBtn: {
    backgroundColor: theme.colors.surface,
    borderRadius: authRadius.xl,
    paddingVertical: 14,
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
  },
  finalBtnText: { color: authTheme.primary, fontSize: 15, fontWeight: '800' },

  // FOOTER
  footer: {
    marginTop: 32,
    alignItems: 'center',
    gap: 10,
  },
  footerDesktop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  footerText: { color: authTheme.textMuted, fontSize: 12 },
  footerLinks: { flexDirection: 'row', flexWrap: 'wrap', gap: 18 },
  footerLink: { color: authTheme.textSoft, fontSize: 12, fontWeight: '700' },
  quickLinks: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 18, paddingVertical: 6, paddingHorizontal: 8 },
  quickLink: { color: authTheme.textSoft, fontSize: 13, fontWeight: '700', ...Platform.select({ web: { textDecorationLine: 'none' } as any }) },
  showcase: { marginTop: 36, gap: 20, backgroundColor: authTheme.card, borderColor: authTheme.cardBorder, borderWidth: 1, borderRadius: 22, padding: 20 },
  showcaseDesktop: { flexDirection: 'row', alignItems: 'center', gap: 36, padding: 32 },
  showcaseText: { gap: 10, alignItems: 'flex-start' },
  leftAlign: { textAlign: 'left', paddingHorizontal: 0, marginHorizontal: 0, alignSelf: 'stretch' },
  showcaseActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 },
  showcaseImgWrap: { borderRadius: 16, overflow: 'hidden', aspectRatio: 1200 / 806, width: '100%', backgroundColor: '#140c06' },
  showcaseImg: { width: '100%', height: '100%' },
}));
