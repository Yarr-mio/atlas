// @ts-check
import { noMagicStringCompare } from './no-magic-string-compare.js';
import { ruleTester } from './rule-tester.js';

ruleTester.run('no-magic-string-compare', noMagicStringCompare, {
  valid: [
    'if (status === Status.enum.done) {}',
    "const DONE = 'done'; if (status === DONE) {}",
    "if (typeof value === 'string') {}",
    "if (name === '') {}",
    'switch (kind) { case Kind.enum.page: break; }',
    "switch (typeof value) { case 'number': break; }",
    "const label = 'a' + 'b';",
  ],
  invalid: [
    {
      code: "if (status === 'done') {}",
      errors: [{ messageId: 'compare', data: { value: 'done' } }],
    },
    {
      code: "if ('done' !== status) {}",
      errors: [{ messageId: 'compare' }],
    },
    {
      code: 'if (status == `done`) {}',
      errors: [{ messageId: 'compare' }],
    },
    {
      code: "switch (kind) { case 'page': break; case 'doc': break; }",
      errors: [{ messageId: 'compare' }, { messageId: 'compare' }],
    },
  ],
});
