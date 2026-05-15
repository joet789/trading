import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  /** Service identity — handy for smoke tests and uptime checks. */
  @Get()
  root(): { service: string; status: string } {
    return { service: 'trading-api', status: 'ok' };
  }

  /** Liveness probe consumed by the platform / load balancer. */
  @Get('health')
  health(): { status: string; uptimeSeconds: number } {
    return { status: 'ok', uptimeSeconds: Math.round(process.uptime()) };
  }
}
