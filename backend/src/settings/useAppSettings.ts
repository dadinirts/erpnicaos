const useAppSettings = () => {
  const settings: Record<string, string> = {};
  settings['app_email'] = process.env.ADMIN_EMAIL || 'noreply@cacaoerp.local';
  settings['app_base_url'] =
    process.env.APP_URL || process.env.CORS_ORIGIN || 'http://localhost:3000';
  return settings;
};

module.exports = useAppSettings;

export {};
