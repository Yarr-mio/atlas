/** 값을 검사하는 스키마(검증 스키마는 쓰는 쪽마다 다르다) */
export interface PatchSchema {
  safeParse(value: unknown): { success: boolean };
}

/** 디자인 패치가 스키마에 맞는지. null(기본으로 되돌리기)인 칸은 검사하지 않는다 */
export function designPatchFits(schema: PatchSchema, patch: object): boolean {
  const values = Object.fromEntries(
    Object.entries(patch).filter(([, value]) => value !== null),
  );
  return schema.safeParse(values).success;
}
