const DEFAULT_DATABASE_URL =
  'postgresql://polaris:polaris@localhost:5432/polaris';
const API_PORT = 3100;
const WEB_PORT = 5180;

/** E2E가 띄우는 API · 웹 주소. 로컬 개발 서버(3000 · 5173)와 겹치지 않는 포트를 쓴다 */
export const E2E = {
  apiPort: API_PORT,
  webPort: WEB_PORT,
  apiUrl: `http://localhost:${API_PORT}`,
  webUrl: `http://localhost:${WEB_PORT}`,
  databaseUrl: process.env.E2E_DATABASE_URL ?? DEFAULT_DATABASE_URL,
} as const;
