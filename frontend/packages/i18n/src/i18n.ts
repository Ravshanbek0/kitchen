/**
 * i18next setup. Uzbek (Latin) is the default language; Russian is the
 * alternative. UI copy lives in locale JSON (uz is the source of truth and
 * must match docs/SPEC.md exactly).
 */
import i18n, { type i18n as I18nType } from "i18next";
import { initReactI18next } from "react-i18next";

import ru from "../locales/ru.json";
import uz from "../locales/uz.json";

export const resources = {
  uz: { translation: uz },
  ru: { translation: ru },
} as const;

export type Language = keyof typeof resources;

export const DEFAULT_LANGUAGE: Language = "uz";

let instance: I18nType | null = null;

/** Create and initialise the shared i18n instance (idempotent). */
export function createI18n(language: Language = DEFAULT_LANGUAGE): I18nType {
  if (instance) return instance;
  i18n.use(initReactI18next).init({
    resources,
    lng: language,
    fallbackLng: DEFAULT_LANGUAGE,
    interpolation: { escapeValue: false },
    returnNull: false,
  });
  instance = i18n;
  return i18n;
}

export default i18n;
