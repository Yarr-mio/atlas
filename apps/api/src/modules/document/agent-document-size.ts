import { HttpStatus } from '@nestjs/common';
import { AGENT_DOCUMENT_MAX_BYTES, ErrorCode } from '@polaris/schema';
import * as Y from 'yjs';
import { AppError } from '@/common/errors/app-error.ts';
import type { ContentReplacement } from '@/modules/document/live-documents.ts';

const BYTES_PER_MEGABYTE = 1_048_576;
/** 도구 호출 하나로 늘어날 수 있는 크기보다 넉넉한 값(200,000자 × 한글 3바이트 = 600KB) */
const TRIAL_MARGIN_BYTES = BYTES_PER_MEGABYTE;
const TRIAL_FROM_BYTES = AGENT_DOCUMENT_MAX_BYTES - TRIAL_MARGIN_BYTES;

const TOO_LARGE = `문서가 ${AGENT_DOCUMENT_MAX_BYTES / BYTES_PER_MEGABYTE}MB를 넘어 저장하지 않았습니다. 내용을 줄이거나 문서를 나누세요.`;

const sizeOf = (doc: Y.Doc): number => Y.encodeStateAsUpdate(doc).byteLength;

/** 사본에 먼저 써 보고 상한을 넘기면 던진다. 이미 넘은 문서를 줄이는 수정은 받는다 */
function assertFits(
  state: Uint8Array,
  write: ContentReplacement['write'],
): void {
  const trial = new Y.Doc();
  try {
    Y.applyUpdate(trial, state);
    const before = sizeOf(trial);
    trial.transact(() => write(trial));
    const after = sizeOf(trial);
    if (after > AGENT_DOCUMENT_MAX_BYTES && after > before) {
      throw new AppError(
        ErrorCode.DocumentTooLarge,
        HttpStatus.PAYLOAD_TOO_LARGE,
        TOO_LARGE,
      );
    }
  } finally {
    trial.destroy();
  }
}

/**
 * 에이전트를 거친 쓰기(제안 수락 포함)에 크기 상한을 건다. 사람의 쓰기는 그대로 둔다.
 * 열린 문서에 썼다가 되돌리면 지운 글이 문서에 남아 계속 커지므로, 큰 문서는 사본에서 먼저 확인한다.
 * 작은 문서는 한 번에 상한까지 커질 수 없어 사본을 만들지 않는다
 */
export function limitAgentWrite(
  replacement: ContentReplacement,
): ContentReplacement {
  if (!replacement.meta?.actor?.viaGrantId) {
    return replacement;
  }
  return {
    ...replacement,
    write: (doc) => {
      const state = Y.encodeStateAsUpdate(doc);
      if (state.byteLength > TRIAL_FROM_BYTES) {
        assertFits(state, replacement.write);
      }
      replacement.write(doc);
    },
  };
}
