import { createContext, useContext, useState, type ReactNode } from 'react';

export type AppLang = 'en' | 'rw' | 'fr';

const STORAGE_KEY = 'sokostyle_lang';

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
} as const;

type MessageKey = keyof typeof MESSAGES.en;

interface LanguageContextValue {
  lang: AppLang;
  setLang: (next: AppLang) => void;
  t: (key: MessageKey) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  setLang: () => {},
  t: (key) => MESSAGES.en[key],
});

function readInitialLang(): AppLang {
  if (typeof window === 'undefined') return 'en';
  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (saved === 'en' || saved === 'rw' || saved === 'fr') return saved;
  return 'en';
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<AppLang>(readInitialLang);

  const setLang = (next: AppLang) => {
    setLangState(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, next);
    }
  };

  const t = (key: MessageKey) => MESSAGES[lang][key] ?? MESSAGES.en[key];

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
