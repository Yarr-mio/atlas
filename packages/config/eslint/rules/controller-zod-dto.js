// @ts-check
import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import { createRule } from './create-rule.js';

/** @typedef {import('@typescript-eslint/utils').TSESTree.Node} Node */

/** 요청 입력을 꺼내는 Nest 파라미터 데코레이터 */
const INPUT_DECORATORS = new Set(['Body', 'Query', 'Param']);
const DTO_NAME = /Dto$/;

/** @param {import('@typescript-eslint/utils').TSESTree.Decorator} decorator */
function inputDecoratorName(decorator) {
  const expression = decorator.expression;
  if (
    expression.type === AST_NODE_TYPES.CallExpression &&
    expression.callee.type === AST_NODE_TYPES.Identifier &&
    INPUT_DECORATORS.has(expression.callee.name)
  ) {
    return expression.callee.name;
  }
  return null;
}

/**
 * 파라미터 타입이 `…Dto` 클래스 참조인가
 * @param {Node} param
 */
function hasDtoType(param) {
  if (
    param.type !== AST_NODE_TYPES.Identifier &&
    param.type !== AST_NODE_TYPES.ObjectPattern
  ) {
    return true;
  }
  const type = param.typeAnnotation?.typeAnnotation;
  return (
    type?.type === AST_NODE_TYPES.TSTypeReference &&
    type.typeName.type === AST_NODE_TYPES.Identifier &&
    DTO_NAME.test(type.typeName.name)
  );
}

export const controllerZodDto = createRule({
  meta: {
    type: 'problem',
    docs: {
      description:
        '컨트롤러의 @Body · @Query · @Param 입력은 createZodDto DTO 타입으로만 받는다',
    },
    schema: [],
    messages: {
      notDto:
        '컨트롤러의 @{{decorator}}() 입력은 createZodDto로 만든 DTO 클래스(이름 …Dto) 타입으로 받아라(R-9). 전역 ZodValidationPipe는 DTO 타입일 때만 검증하므로 string · 인라인 타입 · 인터페이스로 받으면 검증 없이 들어온다. @polaris/schema의 Zod 스키마로 class XxxDto extends createZodDto(Xxx) {}를 만들어 그 타입으로 받아라.',
    },
  },
  defaultOptions: [],
  create(context) {
    return {
      Decorator(node) {
        const decorator = inputDecoratorName(node);
        if (decorator === null || hasDtoType(node.parent)) {
          return;
        }
        context.report({
          node: node.parent,
          messageId: 'notDto',
          data: { decorator },
        });
      },
    };
  },
});
