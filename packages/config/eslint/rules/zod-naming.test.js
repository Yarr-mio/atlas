// @ts-check
import { ruleTester } from './rule-tester.js';
import { zodNaming } from './zod-naming.js';

ruleTester.run('zod-naming', zodNaming, {
  valid: [
    'const Page = z.object({ pageId: z.string(), createdAt: z.date() });',
    "const Status = z.enum(['todo', 'in_progress', 'done']);",
    'const Strict = z.strictObject({ id: z.string(), [key]: z.string() });',
    'const Other = schema.object({ user_id: x });',
    'const Empty = z.object();',
  ],
  invalid: [
    {
      code: 'const Page = z.object({ page_id: z.string() });',
      errors: [{ messageId: 'objectKey', data: { name: 'page_id' } }],
    },
    {
      code: "const Page = z.looseObject({ 'Created-At': z.date() });",
      errors: [{ messageId: 'objectKey', data: { name: 'Created-At' } }],
    },
    {
      code: "const Status = z.enum(['todo', 'InProgress', 'in-review']);",
      errors: [
        { messageId: 'enumValue', data: { name: 'InProgress' } },
        { messageId: 'enumValue', data: { name: 'in-review' } },
      ],
    },
  ],
});
