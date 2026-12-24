import { describe, expect, it } from 'vitest';
import { addApiEndpoint, addApiSchema } from './api-spec-commands.ts';
import { newDoc } from './fixed-doc-test-fixture.ts';
import { checkDocument } from './json.ts';
import { textWithoutNul } from './nul-text.ts';

describe('저장할 내용에서 NUL 빼기', () => {
  it('글에서 NUL만 뺀다. NUL뿐이던 글은 빈 글이 되지 않는다', () => {
    expect(textWithoutNul('앞\0뒤')).toBe('앞뒤');
    expect(textWithoutNul('그대로')).toBe('그대로');
    expect(textWithoutNul('\0 \0')).toBe('\uFFFD');
  });

  it('저장 검증을 통과하고, 내용 어디에도 NUL이 없다', () => {
    const doc = newDoc();
    addApiEndpoint(doc, {
      method: 'get',
      path: '/a\0',
      description: '앞\0뒤',
    });
    addApiEndpoint(doc, { method: 'put', path: '/b', repoAlias: '\0' });
    addApiSchema(doc, { name: 'A' });
    const check = checkDocument(doc, 'api_spec');
    expect(check.ok).toBe(true);
    const text = JSON.stringify(check);
    expect(text).not.toContain('\\u0000');
    expect(text).toContain('앞뒤');
  });
});
