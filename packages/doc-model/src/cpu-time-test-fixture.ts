/** 느린 CI에서도 넉넉한 CPU 시간 */
export const CPU_LIMIT_MS = 5000;
/** 다른 테스트에 CPU를 빼앗겨 기다리는 시간까지 넉넉히 둔다. 판정은 CPU_LIMIT_MS로 한다 */
export const WAIT_MS = 60_000;
const MICROS_PER_MS = 1000;

/** work가 쓴 CPU 시간(ms). 벽시계로 재면 함께 도는 테스트의 부하까지 센다 */
export function cpuMs(work: () => void): number {
  const before = process.threadCpuUsage();
  work();
  const { user, system } = process.threadCpuUsage(before);
  return (user + system) / MICROS_PER_MS;
}
