import type { Extension } from '@hocuspocus/server';
import { denyReason, rejectedSignal } from '@/collab/collab-signals.ts';
import { unsavedDocuments } from '@/collab/unsaved-documents.ts';
import {
  isQaIncidentCollab,
  type QaIncidentCollabContext,
  type QaIncidentCollabService,
} from '@/modules/qa-case/qa-incident-collab.service.ts';

type IncidentServices = Pick<
  QaIncidentCollabService,
  'connect' | 'loadInto' | 'store'
>;

type OwnHooks = Required<
  Pick<
    Extension,
    | 'onAuthenticate'
    | 'onLoadDocument'
    | 'onChange'
    | 'onStoreDocument'
    | 'beforeUnloadDocument'
    | 'afterUnloadDocument'
  >
>;

/** 장애 리포트 문서에만 쓰는 연결, 불러오기, 저장 훅 */
function incidentHooks(services: () => IncidentServices): OwnHooks {
  const unsaved = unsavedDocuments<QaIncidentCollabContext>({
    store: (target, document) => services().store(target, document),
  });
  return {
    async onAuthenticate({ requestHeaders, documentName, connectionConfig }) {
      try {
        const context = await services().connect(
          requestHeaders.get('cookie'),
          documentName,
        );
        connectionConfig.readOnly = context.readOnly;
        return context;
      } catch (error) {
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- Hocuspocus는 { reason }을 받는다
        throw { reason: denyReason(error) };
      }
    },
    async onLoadDocument({ document, context }) {
      await services().loadInto(context as QaIncidentCollabContext, document);
    },
    onChange: () => Promise.resolve(),
    async onStoreDocument({ document, lastContext }) {
      const result = await unsaved.save(
        lastContext as QaIncidentCollabContext,
        document,
      );
      if (!result.ok) {
        document.broadcastStateless(rejectedSignal(result.paths));
      }
    },
    beforeUnloadDocument: ({ document }) => unsaved.saveBeforeUnload(document),
    afterUnloadDocument: () => Promise.resolve(),
  };
}

/** 이름이 장애 리포트면 전용 훅, 아니면 기존 훅으로 넘김, 접속자 알림은 기존 훅 공용 */
export function withQaIncidentCollab(
  documents: Extension,
  services: () => IncidentServices,
): Extension {
  const own = incidentHooks(services);
  const hooksOf = (documentName: string): Extension =>
    isQaIncidentCollab(documentName) ? own : documents;
  return {
    ...documents,
    onAuthenticate: async (payload) =>
      (await hooksOf(payload.documentName).onAuthenticate?.(
        payload,
      )) as unknown,
    onLoadDocument: async (payload) =>
      (await hooksOf(payload.documentName).onLoadDocument?.(
        payload,
      )) as unknown,
    onChange: async (payload) => {
      await hooksOf(payload.documentName).onChange?.(payload);
    },
    onStoreDocument: async (payload) => {
      await hooksOf(payload.documentName).onStoreDocument?.(payload);
    },
    beforeUnloadDocument: async (payload) => {
      await hooksOf(payload.document.name).beforeUnloadDocument?.(payload);
    },
    afterUnloadDocument: async (payload) => {
      await hooksOf(payload.documentName).afterUnloadDocument?.(payload);
    },
  };
}
