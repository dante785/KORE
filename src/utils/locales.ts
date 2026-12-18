export const languages = {
  ko: '한국어',
  en: 'English',
  ja: '日本語',
  zh: '简体中文',
  de: 'Deutsch',
  fr: 'Français',
  es: 'Español',
  pt: 'Português',
  ar: 'العربية',
  id: 'Bahasa Indonesia',
};
export const home = (code: string) => (code === 'ko' ? '/contact' : '/' + code);
