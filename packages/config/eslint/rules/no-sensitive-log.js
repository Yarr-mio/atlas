// @ts-check
import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import { createRule } from './create-rule.js';

/** @typedef {import('@typescript-eslint/utils').TSESTree.Node} Node */

const LOG_METHODS = new Set([
  'log',
  'info',
  'warn',
  'error',
  'debug',
  'trace',
  'fatal',
  'verbose',
]);

const SENSITIVE_WORDS = new Set([
  'token',
  'password',
  'cookie',
  'authorization',
  'body',
  'email',
]);

const CAMEL_BOUNDARY = /([a-z0-9])([A-Z])/g;
const WORD_SEPARATOR = /[\s_-]+/;
const PLURAL_SUFFIX = /s$/;

/**
 * `accessToken` · `ACCESS_TOKEN` · `cookies` 처럼 이름을 이루는 단어 중 민감 단어가 있는가
 * @param {string} name
 */
function isSensitive(name) {
  return name
    .replace(CAMEL_BOUNDARY, '$1 $2')
    .split(WORD_SEPARATOR)
    .some((word) =>
      SENSITIVE_WORDS.has(word.toLowerCase().replace(PLURAL_SUFFIX, '')),
    );
}

/**
 * 프로퍼티 이름(`a.b` · `a['b']` · `{ b: … }`의 b). 계산식이면 null.
 * @param {Node} key
 * @param {boolean} computed
 */
function keyName(key, computed) {
  if (!computed && key.type === AST_NODE_TYPES.Identifier) {
    return key.name;
  }
  if (key.type === AST_NODE_TYPES.Literal && typeof key.value === 'string') {
    return key.value;
  }
  return null;
}

/**
 * @typedef {{ node: Node, name: string }} FoundName
 */

/**
 * @param {import('@typescript-eslint/utils').TSESTree.MemberExpression} node
 * @returns {FoundName[]}
 */
function memberNames(node) {
  const name = keyName(node.property, node.computed);
  const own = name === null ? [] : [{ node: node.property, name }];
  return [...namesIn(node.object), ...own];
}

/**
 * @param {import('@typescript-eslint/utils').TSESTree.ObjectExpression} node
 * @returns {FoundName[]}
 */
function objectNames(node) {
  return node.properties.flatMap((property) => {
    if (property.type === AST_NODE_TYPES.SpreadElement) {
      return namesIn(property.argument);
    }
    const name = keyName(property.key, property.computed);
    const own = name === null ? [] : [{ node: property.key, name }];
    const value = property.shorthand ? [] : namesIn(property.value);
    return [...own, ...value];
  });
}

/**
 * 이름을 찾아 내려갈 하위 식
 * @param {Node} node
 * @returns {Node[]}
 */
function children(node) {
  switch (node.type) {
    case AST_NODE_TYPES.ArrayExpression:
      return node.elements.filter((element) => element !== null);
    case AST_NODE_TYPES.TemplateLiteral:
      return node.expressions;
    case AST_NODE_TYPES.CallExpression:
      return [node.callee, ...node.arguments];
    case AST_NODE_TYPES.SpreadElement:
    case AST_NODE_TYPES.AwaitExpression:
      return [node.argument];
    case AST_NODE_TYPES.ChainExpression:
    case AST_NODE_TYPES.TSAsExpression:
    case AST_NODE_TYPES.TSNonNullExpression:
      return [node.expression];
    default:
      return [];
  }
}

/**
 * 로그 인자 안의 이름(변수 · 프로퍼티 · 객체 키)을 노드와 함께 모은다.
 * @param {Node} node
 * @returns {FoundName[]}
 */
function namesIn(node) {
  switch (node.type) {
    case AST_NODE_TYPES.Identifier:
      return [{ node, name: node.name }];
    case AST_NODE_TYPES.MemberExpression:
      return memberNames(node);
    case AST_NODE_TYPES.ObjectExpression:
      return objectNames(node);
    default:
      return children(node).flatMap(namesIn);
  }
}

/** @param {import('@typescript-eslint/utils').TSESTree.CallExpression} node */
function isLogCall(node) {
  const callee = node.callee;
  return (
    callee.type === AST_NODE_TYPES.MemberExpression &&
    !callee.computed &&
    callee.property.type === AST_NODE_TYPES.Identifier &&
    LOG_METHODS.has(callee.property.name)
  );
}

export const noSensitiveLog = createRule({
  meta: {
    type: 'problem',
    docs: {
      description:
        '로거 호출 인자에 token · password · cookie · authorization · body · email 이름의 값을 넘기지 않는다',
    },
    schema: [],
    messages: {
      sensitive:
        "로그에 '{{name}}'을(를) 넘기지 마라(L-2). 토큰 · 비밀번호 · 쿠키 · 인증 헤더 · 요청 본문 · 이메일은 로그 저장소로 그대로 새어 나간다. 대상을 가리키는 ID(userId · requestId 등)만 남겨라.",
    },
  },
  defaultOptions: [],
  create(context) {
    return {
      CallExpression(node) {
        if (!isLogCall(node)) {
          return;
        }
        for (const found of node.arguments.flatMap(namesIn)) {
          if (isSensitive(found.name)) {
            context.report({
              node: found.node,
              messageId: 'sensitive',
              data: { name: found.name },
            });
          }
        }
      },
    };
  },
});
