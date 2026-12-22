/**
 * The application's single UI language. The root layout wires it into
 * I18nProvider; server-rendered content that depends on the language (the
 * /help user guide) reads it from here too.
 */
export type AppLanguage = "en" | "vi";

export const APP_LANGUAGE: AppLanguage = "vi";
