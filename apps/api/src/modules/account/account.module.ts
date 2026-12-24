import { Module } from '@nestjs/common';
import { AccountController } from '@/modules/account/account.controller.ts';
import { AccountService } from '@/modules/account/account.service.ts';
import { AuthModule } from '@/modules/auth/auth.module.ts';

@Module({
  imports: [AuthModule],
  controllers: [AccountController],
  providers: [AccountService],
  exports: [AccountService],
})
export class AccountModule {}
