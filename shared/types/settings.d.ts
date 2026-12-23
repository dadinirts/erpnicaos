import type { SettingGroup } from './enums';

export type SettingValue = string | number | boolean | null | any[] | Record<string, any>;

export interface MoneyFormatSettings {
  default_currency_code?: string;
  currency_name?: string;
  currency_symbol?: string;
  currency_position?: string;
  decimal_sep?: string;
  thousand_sep?: string;
  cent_precision?: number;
  zero_format?: boolean;
}

export interface AppSettings {
  app_date_format?: string;
  app_language?: string;
  app_country?: string | null;
  app_timezone?: string | null;
  app_email?: string | null;
  app_company_email?: string | null;
  app_has_multi_branch?: boolean;
  app_industry?: string;
  app_early_access?: boolean;
  [key: string]: SettingValue;
}

export interface CompanySettings {
  company_name?: string;
  company_tagline?: string;
  company_primary_color?: string;
  company_logo?: string;
  company_icon?: string;
  company_address?: string;
  company_state?: string;
  company_country?: string;
  company_email?: string;
  company_phone?: string;
  company_website?: string;
  company_tax_number?: string;
  company_vat_number?: string;
  company_reg_number?: string;
  company_bank_account?: string;
  [key: string]: SettingValue;
}

export interface FinanceSettings {
  last_invoice_number?: number;
  last_quote_number?: number;
  last_offer_number?: number;
  last_payment_number?: number;
  invoice_prefix?: string;
  quote_prefix?: string;
  offer_prefix?: string;
  [key: string]: SettingValue;
}

export interface SettingsState {
  app_settings?: AppSettings;
  company_settings?: CompanySettings;
  money_format_settings?: MoneyFormatSettings;
  finance_settings?: FinanceSettings;
  [key: string]: any;
}

export interface SettingGroupKey {
  settingCategory: SettingGroup;
  settingKey: string;
  settingValue: SettingValue;
}
