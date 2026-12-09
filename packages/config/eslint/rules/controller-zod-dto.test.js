// @ts-check
import { controllerZodDto } from './controller-zod-dto.js';
import { ruleTester } from './rule-tester.js';

ruleTester.run('controller-zod-dto', controllerZodDto, {
  valid: [
    `class PagesController {
      create(@Body() body: CreatePageDto, @Param() params: PageParamsDto) {}
      list(@Query() query: ListPagesQueryDto, @Req() req: Request) {}
    }`,
    `class PagesController {
      update(@Body() { title }: UpdatePageDto) {}
    }`,
    `@Controller('pages')
    class PagesController {}`,
  ],
  invalid: [
    {
      code: `class PagesController {
        get(@Param('id') id: string) {}
      }`,
      errors: [{ messageId: 'notDto', data: { decorator: 'Param' } }],
    },
    {
      code: `class PagesController {
        create(@Body() body: { title: string }) {}
      }`,
      errors: [{ messageId: 'notDto', data: { decorator: 'Body' } }],
    },
    {
      code: `class PagesController {
        list(@Query() query) {}
      }`,
      errors: [{ messageId: 'notDto', data: { decorator: 'Query' } }],
    },
    {
      code: `class PagesController {
        create(@Body() body: CreatePageInput) {}
      }`,
      errors: [{ messageId: 'notDto' }],
    },
  ],
});
