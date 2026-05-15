import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';

/**
 * Root module. As the API grows this composes feature modules — auth,
 * portfolios, community, news, watchlists (see PLAN.md §3).
 */
@Module({
  controllers: [AppController],
})
export class AppModule {}
