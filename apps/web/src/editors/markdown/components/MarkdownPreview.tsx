import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { livePreview } from '@/editors/markdown/lib/live-preview';
import { webLinks } from '@/editors/markdown/lib/web-links';
import {
  wikilinks as wikilinkExtensions,
  type WikilinkSource,
  WikilinkSourceBox,
} from '@/editors/markdown/wikilinks';
import '@/editors/markdown/components/markdown-editor.css';
import '@/editors/markdown/wikilinks/components/wikilinks.css';

export interface MarkdownPreviewProps {
  /** Markdown 원문 */
  text: string;
  /** 위키링크 대상 · 열기. 없으면(불러오는 중) 모양만 입힌다 */
  wikilinks?: WikilinkSource;
}

/** 문서 연결 없이 Markdown 글을 개발 문서 편집기와 같은 모양으로 보여 주는 읽기 전용 미리보기 */
export function MarkdownPreview({ text, wikilinks }: MarkdownPreviewProps) {
  const host = useRef<HTMLDivElement>(null);
  const wikilinkBox = useMemo(() => new WikilinkSourceBox(), []);
  useEffect(() => wikilinkBox.set(wikilinks ?? null), [wikilinkBox, wikilinks]);
  useLayoutEffect(() => {
    if (host.current === null) {
      return undefined;
    }
    const view = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: text,
        extensions: [
          markdown({ base: markdownLanguage }),
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({
            role: 'document',
            'aria-multiline': 'false',
          }),
          EditorState.readOnly.of(true),
          EditorView.editable.of(false),
          livePreview,
          webLinks,
          wikilinkExtensions(wikilinkBox),
        ],
      }),
    });
    return () => view.destroy();
  }, [text, wikilinkBox]);
  return <div ref={host} className="markdown-editor markdown-preview" />;
}
