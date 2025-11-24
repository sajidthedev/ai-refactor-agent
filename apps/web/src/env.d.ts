/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SIGNING_SECRET: string;
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_API_URL?: string; // Alternative name for API base URL
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
