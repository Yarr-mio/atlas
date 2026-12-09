// @ts-check
import { controllerZodDto } from './controller-zod-dto.js';
import { noCommentedCode } from './no-commented-code.js';
import { noMagicStringCompare } from './no-magic-string-compare.js';
import { noSensitiveLog } from './no-sensitive-log.js';
import { zodNaming } from './zod-naming.js';

/** 자체 규칙 플러그인. 프리셋에서 `polaris/<규칙>`으로 켠다. */
export const polaris = {
  meta: { name: '@polaris/eslint-plugin' },
  rules: {
    'controller-zod-dto': controllerZodDto,
    'no-commented-code': noCommentedCode,
    'no-magic-string-compare': noMagicStringCompare,
    'no-sensitive-log': noSensitiveLog,
    'zod-naming': zodNaming,
  },
};
