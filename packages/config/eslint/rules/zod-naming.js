// @ts-check
import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import { createRule } from './create-rule.js';

/** @typedef {import('@typescript-eslint/utils').TSESTree.CallExpression} CallExpression */

const ZOD_NAMESPACE = 'z';
const OBJECT_FACTORIES = new Set(['object', 'strictObject', 'looseObject']);
const ENUM_FACTORIES = new Set(['enum']);
const CAMEL_CASE = /^[a-z][a-zA-Z0-9]*$/;
const SNAKE_CASE = /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/;

/**
 * `z.<이름>(…)` 호출의 이름. z 네임스페이스 호출이 아니면 null.
 * @param {CallExpression} node
 */
function zodFactory(node) {
  const callee = node.callee;
  if (
    callee.type === AST_NODE_TYPES.MemberExpression &&
    !callee.computed &&
    callee.object.type === AST_NODE_TYPES.Identifier &&
    callee.object.name === ZOD_NAMESPACE &&
    callee.property.type === AST_NODE_TYPES.Identifier
  ) {
    return callee.property.name;
  }
  return null;
}

export const zodNaming = createRule({
  meta: {
    type: 'problem',
    docs: {
      description:
        'z.object 키는 camelCase, z.enum 값은 snake_case로 쓴다(API 이름 규칙)',
    },
    schema: [],
    messages: {
      objectKey:
        "API 객체 키 '{{name}}'은(는) camelCase로 써라(R-6). JSON 필드 이름이 API · MCP · 클라이언트에서 한 규칙으로 맞아야 한다. 예: user_id → userId",
      enumValue:
        "enum 값 '{{name}}'은(는) snake_case로 써라(R-6). enum 값은 DB · API · MCP에 그대로 실리므로 소문자_밑줄 한 형식으로 맞춘다. 예: InProgress → in_progress",
    },
  },
  defaultOptions: [],
  create(context) {
    /** @param {import('@typescript-eslint/utils').TSESTree.ObjectExpression} shape */
    function checkKeys(shape) {
      for (const property of shape.properties) {
        if (property.type !== AST_NODE_TYPES.Property || property.computed) {
          continue;
        }
        const key = property.key;
        const name =
          key.type === AST_NODE_TYPES.Identifier ? key.name : String(key.value);
        if (!CAMEL_CASE.test(name)) {
          context.report({ node: key, messageId: 'objectKey', data: { name } });
        }
      }
    }

    /** @param {import('@typescript-eslint/utils').TSESTree.ArrayExpression} values */
    function checkValues(values) {
      for (const element of values.elements) {
        if (
          element?.type === AST_NODE_TYPES.Literal &&
          typeof element.value === 'string' &&
          !SNAKE_CASE.test(element.value)
        ) {
          context.report({
            node: element,
            messageId: 'enumValue',
            data: { name: element.value },
          });
        }
      }
    }

    return {
      CallExpression(node) {
        const factory = zodFactory(node);
        const [first] = node.arguments;
        if (factory === null || !first) {
          return;
        }
        if (
          OBJECT_FACTORIES.has(factory) &&
          first.type === AST_NODE_TYPES.ObjectExpression
        ) {
          checkKeys(first);
        }
        if (
          ENUM_FACTORIES.has(factory) &&
          first.type === AST_NODE_TYPES.ArrayExpression
        ) {
          checkValues(first);
        }
      },
    };
  },
});
