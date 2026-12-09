// @ts-check
import { noSensitiveLog } from './no-sensitive-log.js';
import { ruleTester } from './rule-tester.js';

ruleTester.run('no-sensitive-log', noSensitiveLog, {
  valid: [
    "logger.info({ userId: user.id }, 'login');",
    "this.logger.warn('token expired', { requestId });",
    'console.error(`failed ${workspaceId}`);',
    'tokens.push(token);',
    'res.json({ email });',
  ],
  invalid: [
    {
      code: "logger.info({ token }, 'issued');",
      errors: [{ messageId: 'sensitive', data: { name: 'token' } }],
    },
    {
      code: 'this.logger.error(req.body);',
      errors: [{ messageId: 'sensitive', data: { name: 'body' } }],
    },
    {
      code: "logger.debug(req.headers['authorization']);",
      errors: [{ messageId: 'sensitive', data: { name: 'authorization' } }],
    },
    {
      code: 'console.log(`user ${user.email}`);',
      errors: [{ messageId: 'sensitive', data: { name: 'email' } }],
    },
    {
      code: 'logger.warn({ accessToken: session.accessToken });',
      errors: [{ messageId: 'sensitive' }, { messageId: 'sensitive' }],
    },
    {
      code: 'logger.info({ ...cookies });',
      errors: [{ messageId: 'sensitive', data: { name: 'cookies' } }],
    },
    {
      code: 'logger.fatal(JSON.stringify(USER_PASSWORD));',
      errors: [{ messageId: 'sensitive', data: { name: 'USER_PASSWORD' } }],
    },
  ],
});
