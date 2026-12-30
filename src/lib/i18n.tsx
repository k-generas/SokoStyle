import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from './firebase';

export type AppLang = 'en' | 'rw' | 'fr' | 'sw';
export type AppCountryCode = 'RW' | 'KE' | 'UG' | 'ZA';
export type CountryAvail = 'live' | 'beta' | 'coming_soon';

const STORAGE_KEY = 'sokostyle_lang';
const COUNTRY_STORAGE_KEY = 'sokostyle_country';
const ALL_LANGS: AppLang[] = ['en', 'rw', 'fr', 'sw'];

const MESSAGES = {
  en: {
    discover: 'Discover',
    offers: 'Offers',
    solutions: 'Solutions',
    pricing: 'Pricing',
    resources: 'Resources',
    signIn: 'Sign in',
    getStarted: 'Get Started',
    trackTab: 'Track code',
    activityTab: 'My Activity',
    favoritesTab: 'Favorites',
    supportTab: 'Support',
    joinQueue: 'Join queue',
    bookSlot: 'Book slot',
    getQueueTicket: 'Get queue ticket',
    requestAppointment: 'Request appointment',
    searchPlaceholder: 'Search barbershop, salon, or service...',
    allDistricts: 'All districts',
    allCategories: 'All categories',
    offersHeading: 'Verified Salon Promotions & Deals',
    offersEmpty: 'No active promotions are live right now. Business owners can publish real offers directly from their dashboard.',
  },
  rw: {
    discover: 'Shakisha',
    offers: 'Amamaza',
    solutions: 'Ibisubizo',
    pricing: 'Ibiciro',
    resources: 'Ubufasha',
    signIn: 'Injira',
    getStarted: 'Tangira',
    trackTab: 'Kurikirana kode',
    activityTab: 'Ibikorwa byanjye',
    favoritesTab: 'Ibyo nkunda',
    supportTab: 'Ubufasha',
    joinQueue: 'Injira mu murongo',
    bookSlot: 'Fata gahunda',
    getQueueTicket: 'Bona itike y’umurongo',
    requestAppointment: 'Saba gahunda',
    searchPlaceholder: 'Shaka salon cyangwa serivisi...',
    allDistricts: 'Uturere twose',
    allCategories: 'Ibyiciro byose',
    offersHeading: 'Promosiyo za Salon zemejwe',
    offersEmpty: 'Nta promosiyo iri gukora ubu. Ba nyiri salon bashobora gutangaza promosiyo nyazo bavuye muri dashboard yabo.',
  },
  fr: {
    discover: 'Découvrir',
    offers: 'Offres',
    solutions: 'Solutions',
    pricing: 'Tarifs',
    resources: 'Ressources',
    signIn: 'Connexion',
    getStarted: 'Commencer',
    trackTab: 'Suivre un code',
    activityTab: 'Mon activité',
    favoritesTab: 'Favoris',
    supportTab: 'Support',
    joinQueue: 'File d’attente',
    bookSlot: 'Réserver',
    getQueueTicket: 'Prendre un ticket',
    requestAppointment: 'Demander un rendez-vous',
    searchPlaceholder: 'Rechercher un salon ou service...',
    allDistricts: 'Tous les districts',
    allCategories: 'Toutes catégories',
    offersHeading: 'Promotions et offres vérifiées',
    offersEmpty: 'Aucune promotion active pour le moment. Les propriétaires peuvent publier des offres depuis leur tableau de bord.',
  },
  sw: {
    discover: 'Gundua',
    offers: 'Ofa',
    solutions: 'Suluhisho',
    pricing: 'Bei',
    resources: 'Msaada',
    signIn: 'Ingia',
    getStarted: 'Anza Sasa',
    trackTab: 'Fuatilia msimbo',
    activityTab: 'Shughuli zangu',
    favoritesTab: 'Vipendwa',
    supportTab: 'Msaada',
    joinQueue: 'Jiunge na foleni',
    bookSlot: 'Weka miadi',
    getQueueTicket: 'Pata tiketi ya foleni',
    requestAppointment: 'Omba miadi',
    searchPlaceholder: 'Tafuta saluni, kinyozi, au huduma...',
    allDistricts: 'Wilaya zote',
    allCategories: 'Aina zote',
    offersHeading: 'Ofa na Punguzo Zilizothibitishwa',
    offersEmpty: 'Hakuna ofa zinazoendelea kwa sasa. Wamiliki wa saluni wanaweza kuchapisha ofa kutoka kwenye dashibodi yao.',
  },
} as const;

type MessageKey = keyof typeof MESSAGES.en;

interface LanguageContextValue {
  lang: AppLang;
  setLang: (next: AppLang) => void;
  countryCode: AppCountryCode;
  setCountryCode: (next: AppCountryCode) => void;
  enabledLanguages: AppLang[];
  countryAvailability: Record<string, CountryAvail>;
  extraReservedSubdomains: string[];
  t: (key: MessageKey) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  setLang: () => {},
  countryCode: 'RW',
  setCountryCode: () => {},
  enabledLanguages: ALL_LANGS,
  countryAvailability: {},
  extraReservedSubdomains: [],
  t: (key) => MESSAGES.en[key],
});

function readInitialLang(): AppLang {
  if (typeof window === 'undefined') return 'en';
  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (saved === 'en' || saved === 'rw' || saved === 'fr' || saved === 'sw') return saved;
  return 'en';
}

function readInitialCountry(): AppCountryCode {
  if (typeof window === 'undefined') return 'RW';
  const saved = window.localStorage.getItem(COUNTRY_STORAGE_KEY);
  if (saved === 'RW' || saved === 'KE' || saved === 'UG' || saved === 'ZA') return saved;
  return 'RW';
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<AppLang>(readInitialLang);
  const [countryCode, setCountryState] = useState<AppCountryCode>(readInitialCountry);
  const [enabledLanguages, setEnabledLanguages] = useState<AppLang[]>(ALL_LANGS);
  const [countryAvailability, setCountryAvailability] = useState<Record<string, CountryAvail>>({});
  const [extraReservedSubdomains, setExtraReservedSubdomains] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    void getDoc(doc(db, 'platformConfig', 'global'))
      .then((snap) => {
        if (!active || !snap.exists()) return;
        const data = snap.data() as {
          enabledLanguages?: string[];
          countryAvailability?: Record<string, CountryAvail>;
          extraReservedSubdomains?: string[];
        };
        if (Array.isArray(data.enabledLanguages) && data.enabledLanguages.length > 0) {
          const valid = data.enabledLanguages.filter(
            (l): l is AppLang => l === 'en' || l === 'rw' || l === 'fr' || l === 'sw',
          );
          if (valid.length > 0) {
            setEnabledLanguages(valid);
            setLangState((curr) => (valid.includes(curr) ? curr : valid[0]));
          }
        }
        if (data.countryAvailability && typeof data.countryAvailability === 'object') {
          setCountryAvailability(data.countryAvailability);
        }
        if (Array.isArray(data.extraReservedSubdomains)) {
          setExtraReservedSubdomains(
            data.extraReservedSubdomains.map((s) => String(s).trim().toLowerCase()).filter(Boolean),
          );
        }
      })
      .catch(() => {
        // Silently fall back to static defaults when offline or unconfigured
      });
    return () => {
      active = false;
    };
  }, []);

  const setLang = (next: AppLang) => {
    if (!enabledLanguages.includes(next)) return;
    setLangState(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, next);
    }
  };

  const setCountryCode = (next: AppCountryCode) => {
    setCountryState(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(COUNTRY_STORAGE_KEY, next);
    }
  };

  const t = (key: MessageKey) => MESSAGES[lang][key] ?? MESSAGES.en[key];

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        countryCode,
        setCountryCode,
        enabledLanguages,
        countryAvailability,
        extraReservedSubdomains,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
