import { type INestApplication, Logger, ShutdownSignal } from '@nestjs/common';

const SIGNALS = [ShutdownSignal.SIGTERM, ShutdownSignal.SIGINT];
/** 남은 저장을 기다리는 시간(5초)보다 길고, 종료 신호 뒤 강제 종료까지의 흔한 유예(10초)보다 짧게 */
const SHUTDOWN_LIMIT_MS = 8_000;

/** DB가 응답하지 않으면 연결 끊기가 끝나지 않는다. 그래도 정해진 시간에는 프로세스를 끝낸다 */
function exitAfterLimit(): void {
  setTimeout(() => {
    new Logger('Shutdown').error('제한 시간 안에 종료를 마치지 못해 끝냅니다');
    process.exit(1);
  }, SHUTDOWN_LIMIT_MS).unref();
}

/** 배포 · 재시작 신호를 받으면 모듈의 종료 코드(저장을 기다리던 편집 저장 등)를 돌리고 끝낸다 */
export function shutDownOnSignals(app: INestApplication): void {
  app.enableShutdownHooks(SIGNALS);
  SIGNALS.forEach((signal) => process.once(signal, exitAfterLimit));
}
