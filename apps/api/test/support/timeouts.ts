/** 테스트 DB 컨테이너를 띄우고 앱을 시작하는 beforeAll 제한 */
export const CONTAINER_TIMEOUT_MS = 120_000;
/** DB에 더해 저장소(MinIO) 컨테이너까지 띄우는 beforeAll 제한 */
export const STORAGE_CONTAINER_TIMEOUT_MS = 180_000;
