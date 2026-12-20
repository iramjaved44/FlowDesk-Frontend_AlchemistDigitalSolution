/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the FlowDesk Backend REST API, e.g. https://api.example.com/api/v1 */
  readonly VITE_API_URL?: string;
  /** "true" (default) = built-in mock data, "false" = talk to the live backend */
  readonly VITE_USE_MOCK?: string;
  /** "true" = backend session lives in an HttpOnly cookie (recommended for production) */
  readonly VITE_USE_COOKIE_AUTH?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
