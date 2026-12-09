// @ts-check
import { parse } from '@typescript-eslint/parser';
import { AST_NODE_TYPES, AST_TOKEN_TYPES } from '@typescript-eslint/utils';
import { createRule } from './create-rule.js';

/**
 * @typedef {import('@typescript-eslint/utils').TSESTree.Comment} Comment
 * @typedef {import('@typescript-eslint/utils').TSESTree.ProgramStatement} Statement
 */

/** eslint · ts · prettier 지시문, `///` 참조, JSDoc(`/**`)은 코드가 아니다 */
const DIRECTIVE = /^\s*(eslint|@ts-|prettier-ignore|global\s)|^[/*]/;

/** 단어 하나 · `TODO: 설명` 같은 문장도 JS로 파싱되므로 코드로 보지 않는 문장 종류 */
const PROSE_STATEMENTS = new Set([
  AST_NODE_TYPES.BreakStatement,
  AST_NODE_TYPES.ContinueStatement,
  AST_NODE_TYPES.EmptyStatement,
  AST_NODE_TYPES.LabeledStatement,
]);

/** 식 문장은 실행하는 식(호출 · 대입 등)일 때만 코드로 본다. `e.g.` · `re-render` 같은 문장 제외 */
const CODE_EXPRESSIONS = new Set([
  AST_NODE_TYPES.ArrowFunctionExpression,
  AST_NODE_TYPES.AssignmentExpression,
  AST_NODE_TYPES.AwaitExpression,
  AST_NODE_TYPES.CallExpression,
  AST_NODE_TYPES.ChainExpression,
  AST_NODE_TYPES.NewExpression,
  AST_NODE_TYPES.TaggedTemplateExpression,
  AST_NODE_TYPES.UpdateExpression,
]);

/** @param {Statement} statement */
function isCodeStatement(statement) {
  if (statement.type === AST_NODE_TYPES.ExpressionStatement) {
    return CODE_EXPRESSIONS.has(statement.expression.type);
  }
  return !PROSE_STATEMENTS.has(statement.type);
}

/** @param {string} text */
function isCode(text) {
  try {
    return parse(text).body.some(isCodeStatement);
  } catch {
    return false;
  }
}

/**
 * 줄이 이어지는 `//` 주석을 한 덩어리로 묶는다(여러 줄로 주석 처리된 코드를 한 번에 판정).
 * @param {Comment[]} comments
 * @returns {Comment[][]}
 */
function groupComments(comments) {
  /** @type {Comment[][]} */
  const groups = [];
  for (const comment of comments) {
    const group = groups.at(-1);
    const last = group?.at(-1);
    const continues =
      last?.type === AST_TOKEN_TYPES.Line &&
      comment.type === AST_TOKEN_TYPES.Line &&
      comment.loc.start.line === last.loc.end.line + 1;
    if (group && continues) {
      group.push(comment);
    } else {
      groups.push([comment]);
    }
  }
  return groups;
}

export const noCommentedCode = createRule({
  meta: {
    type: 'suggestion',
    docs: { description: '주석 처리된 코드를 남기지 않는다' },
    schema: [],
    messages: {
      commented:
        '주석 처리된 코드를 지워라(코딩 철학: 불필요한 주석 금지). 이전 코드는 git 기록에 남아 있다. 설명이 목적이면 코드 대신 문장으로 써라.',
    },
  },
  defaultOptions: [],
  create(context) {
    return {
      Program() {
        const comments = context.sourceCode
          .getAllComments()
          .filter((comment) => !DIRECTIVE.test(comment.value));
        for (const group of groupComments(comments)) {
          const joined = group.map((comment) => comment.value).join('\n');
          const first = group[0];
          const last = group.at(-1);
          if (!first || !last) {
            continue;
          }
          if (isCode(joined) || group.some((c) => isCode(c.value))) {
            context.report({
              loc: { start: first.loc.start, end: last.loc.end },
              messageId: 'commented',
            });
          }
        }
      },
    };
  },
});
