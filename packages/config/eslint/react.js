// @ts-check
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import importX from 'eslint-plugin-import-x';
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import { base } from './base.js';
import { PARENT_IMPORT, restrictedImports } from './restricted-imports.js';

const FEATURE_DEEP_IMPORT = {
  regex: '^@/features/[^/]+/.+',
  message:
    '기능 내부 파일을 직접 import하지 마라(F-3). features/<이름>/index.ts에서 export하고 @/features/<이름>으로 import하라.',
};

/** @param {string[]} layers */
function upperLayers(layers) {
  return {
    regex: `^@/(${layers.join('|')})(/|$)`,
    message: `의존 방향은 routes → features → editors → ui다(F-3). 이 폴더에서 ${layers.join(' · ')}를 import할 수 없다. 공통으로 쓸 코드는 아래 층(shared · ui)으로 옮겨라.`,
  };
}

const YJS_DIRECT = {
  name: 'yjs',
  message:
    'features · routes에서 Y.Doc을 직접 다루지 마라(ST-4). packages/doc-model의 선택 함수 · 쓰기 명령을 써라.',
  allowTypeImports: true,
};

const HEX_COLOR = '/#[0-9a-fA-F]{3,8}\\b/';
const HEX_MESSAGE =
  'hex 색상을 직접 쓰지 마라(D-1). tokens.css의 의미 토큰 클래스 · 변수를 써라.';

/**
 * 기능 폴더마다 "다른 기능의 내부 파일 금지"를 만든다. 같은 기능 안의 내부 경로 import는 허용한다.
 * @param {string} appRoot
 */
function featureBoundaries(appRoot) {
  const featuresDir = join(appRoot, 'src/features');
  if (!existsSync(featuresDir)) {
    return [];
  }
  const names = readdirSync(featuresDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  return names.map((name) =>
    importRule(
      [`src/features/${name}/**`],
      [
        { ...FEATURE_DEEP_IMPORT, regex: `^@/features/(?!${name}/)[^/]+/.+` },
        upperLayers(['routes']),
      ],
      [YJS_DIRECT],
    ),
  );
}

/**
 * .tsx 전용: hex 색 · HTML 문자열 렌더 금지
 * @type {import('eslint').Linter.Config}
 */
const TSX_CONFIG = {
  files: ['**/*.tsx'],
  rules: {
    'no-restricted-syntax': [
      'error',
      { selector: `Literal[value=${HEX_COLOR}]`, message: HEX_MESSAGE },
      {
        selector: `TemplateElement[value.raw=${HEX_COLOR}]`,
        message: HEX_MESSAGE,
      },
      {
        selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
        message:
          'HTML 문자열 렌더는 금지다(S-2). React 요소로 렌더하고, Markdown은 HTML을 허용하지 않는 렌더러를 써라.',
      },
    ],
  },
};

/**
 * @param {string[]} files
 * @param {import('./restricted-imports.js').ImportPattern[]} patterns
 * @param {import('./restricted-imports.js').ImportPath[]} [paths]
 */
function importRule(files, patterns, paths) {
  return {
    files,
    rules: {
      '@typescript-eslint/no-restricted-imports': restrictedImports(
        [PARENT_IMPORT, ...patterns],
        paths,
      ),
    },
  };
}

/**
 * 층별 import 방향 (routes → features → editors → ui)
 * @param {string} appRoot
 */
function layerConfigs(appRoot) {
  return [
    importRule(['src/routes/**'], [FEATURE_DEEP_IMPORT], [YJS_DIRECT]),
    ...featureBoundaries(appRoot),
    importRule(['src/editors/**'], [upperLayers(['features', 'routes'])]),
    importRule(['src/ui/**'], [upperLayers(['features', 'routes', 'editors'])]),
    importRule(['src/shared/**'], [upperLayers(['features', 'routes'])]),
  ];
}

/**
 * apps/web 프리셋.
 * @param {string} appRoot
 */
export function react(appRoot) {
  return tseslint.config(
    ...base(appRoot),
    reactHooks.configs.flat['recommended-latest'],
    {
      languageOptions: { globals: globals.browser },
      plugins: { 'import-x': importX },
      settings: {
        'import-x/resolver-next': [
          createTypeScriptImportResolver({ project: appRoot }),
        ],
      },
      rules: {
        'react-hooks/rules-of-hooks': 'error',
        'react-hooks/exhaustive-deps': 'error',
        'import-x/no-cycle': 'error',
        '@typescript-eslint/no-restricted-imports': restrictedImports([
          PARENT_IMPORT,
          FEATURE_DEEP_IMPORT,
        ]),
      },
    },
    TSX_CONFIG,
    ...layerConfigs(appRoot),
  );
}
