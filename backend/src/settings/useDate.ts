import type { AppSettings } from '@shared/settings';

const useDate = ({ settings }: { settings: AppSettings }): { dateFormat: string | undefined } => {
  const dateFormat =
    settings?.app_date_format ||
    (settings?.['idurar_app_date_format'] as string | undefined) ||
    'DD/MM/YYYY';

  return {
    dateFormat,
  };
};

module.exports = useDate;

export {};
