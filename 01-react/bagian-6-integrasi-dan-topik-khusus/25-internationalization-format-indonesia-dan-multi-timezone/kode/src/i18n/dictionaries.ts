// File: src/i18n/dictionaries.ts
export type SupportedLocale = 'id' | 'en';
export type I18nNamespace = 'common' | 'booking';

export type DictionaryMap = Readonly<Record<string, string>>;

const NAMESPACE_LOADERS: Record<SupportedLocale, Record<I18nNamespace, () => Promise<DictionaryMap>>> = {
  id: {
    common: async () => ({
      title: 'Konsol Jadwal Multi-Timezone AntreRapi',
      localeLabel: 'Bahasa Aktif',
      timezoneLabel: 'Zona Waktu Outlet',
      feeLabel: 'Biaya Layanan',
      queueSummary_one: '{count} pasien menunggu di antrean',
      queueSummary_other: '{count} pasien menunggu di antrean',
    }),
    booking: async () => ({
      slotTimeLabel: 'Waktu Kunjungan',
      confirmedBadge: 'Jadwal Terkonfirmasi',
    }),
  },
  en: {
    common: async () => ({
      title: 'AntreRapi Multi-Timezone Schedule Console',
      localeLabel: 'Active Language',
      timezoneLabel: 'Outlet Timezone',
      feeLabel: 'Service Fee',
      queueSummary_one: '{count} patient waiting in queue',
      queueSummary_other: '{count} patients waiting in queue',
    }),
    booking: async () => ({
      slotTimeLabel: 'Appointment Time',
      confirmedBadge: 'Schedule Confirmed',
    }),
  },
};

export async function loadNamespace(
  locale: SupportedLocale,
  namespace: I18nNamespace,
): Promise<DictionaryMap> {
  return NAMESPACE_LOADERS[locale][namespace]();
}

export function getLocaleDirection(locale: string): 'ltr' | 'rtl' {
  return locale.startsWith('ar') || locale.startsWith('he') ? 'rtl' : 'ltr';
}

export function formatMessage(
  dict: DictionaryMap,
  key: string,
  params: Readonly<Record<string, string | number>> = {},
): string {
  const template = dict[key] ?? key;
  return template.replace(/\{(\w+)\}/g, (_, token: string) =>
    params[token] !== undefined ? String(params[token]) : `{${token}}`,
  );
}

export function formatPlural(
  dict: DictionaryMap,
  baseKey: string,
  count: number,
  locale: SupportedLocale,
): string {
  const rule = new Intl.PluralRules(locale).select(count);
  const resolvedKey = dict[`${baseKey}_${rule}`] !== undefined ? `${baseKey}_${rule}` : `${baseKey}_other`;
  return formatMessage(dict, resolvedKey, { count });
}
