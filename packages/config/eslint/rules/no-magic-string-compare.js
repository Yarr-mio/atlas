// @ts-check
import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import { createRule } from './create-rule.js';

/** @typedef {import('@typescript-eslint/utils').TSESTree.Node} Node */

const EQUALITY_OPERATORS = new Set(['===', '!==', '==', '!=']);
const EMPTY_STRING = '';
const TYPEOF = 'typeof';

/**
 * 비교 대상인 문자열 리터럴 값. 식이 들어간 템플릿 리터럴 · 문자열이 아닌 값은 null.
 * @param {Node} node
 * @returns {string | null}
 */
function stringValue(node) {
  if (node.type === AST_NODE_TYPES.Literal) {
    return typeof node.value === 'string' ? node.value : null;
  }
  if (
    node.type === AST_NODE_TYPES.TemplateLiteral &&
    node.expressions.length === 0
  ) {
    return node.quasis[0]?.value.cooked ?? null;
  }
  return null;
}

/** @param {Node} node */
function isTypeof(node) {
  return (
    node.type === AST_NODE_TYPES.UnaryExpression && node.operator === TYPEOF
  );
}

export const noMagicStringCompare = createRule({
  meta: {
    type: 'suggestion',
    docs: {
      description:
        '=== · switch case에서 문자열 리터럴과 직접 비교하지 않는다(상수 · Zod enum으로)',
    },
    schema: [],
    messages: {
      compare:
        "문자열 리터럴 '{{value}}'로 직접 비교하지 마라(코딩 철학: 매직 문자열 금지). 오타가 나도 검사가 못 잡고, 값이 바뀌면 모든 비교를 찾아 고쳐야 한다. 이름 있는 상수(as const 객체)나 @polaris/schema의 Zod enum 값(예: Status.enum.done)과 비교하라.",
    },
  },
  defaultOptions: [],
  create(context) {
    /**
     * @param {Node} literal
     * @param {Node} other
     */
    function check(literal, other) {
      const value = stringValue(literal);
      if (value === null || value === EMPTY_STRING || isTypeof(other)) {
        return;
      }
      context.report({ node: literal, messageId: 'compare', data: { value } });
    }

    return {
      BinaryExpression(node) {
        if (!EQUALITY_OPERATORS.has(node.operator)) {
          return;
        }
        check(node.left, node.right);
        check(node.right, node.left);
      },
      SwitchCase(node) {
        if (node.test) {
          check(node.test, node.parent.discriminant);
        }
      },
    };
  },
});
