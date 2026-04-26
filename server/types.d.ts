export type CountryI18n = {
  language: string;
  fallback_language: string;
  voice_locale: string;
};

export type CountryConfig = {
  id: string;
  name: string;
  currency: string;
  currencySymbol: string;
  automationWeight: number;
  wageKey: string;
  opportunityTypes: string[];
  laborRegion: string;
  riskCalibration: number;
  i18n?: CountryI18n;
  labels: {
    demand: Record<string, string>;
    growth: Record<string, string>;
  };
};
