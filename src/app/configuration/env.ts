export const env = {
  name: (import.meta.env.VITE_APP_ENV ?? 'development') as 'development' | 'production',
  isDev: import.meta.env.DEV,
  version: __APP_VERSION__,
};
