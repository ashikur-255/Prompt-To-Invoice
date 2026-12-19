import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../database/prisma.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Liveness and database status check' })
  async check() {
    let dbStatus = 'disconnected';
    if (process.env.SKIP_DB_CONNECT !== 'true') {
      try {
        await Promise.race([
          this.prisma.$queryRaw`SELECT 1`,
          new Promise((_, reject) => setTimeout(() => reject(new Error('DB ping timeout')), 1500)),
        ]);
        dbStatus = 'connected';
      } catch {
        dbStatus = 'disconnected';
      }
    }

    return {
      status: 'ok',
      service: 'prompttoinvoice-api',
      database: dbStatus,
      uptimeSeconds: Math.floor(process.uptime()),
    };
  }

  @Get('ready')
  @ApiOperation({ summary: 'Readiness probe (503 if database is unavailable)' })
  async ready() {
    try {
      await Promise.race([
        this.prisma.$queryRaw`SELECT 1`,
        new Promise((_, reject) => setTimeout(() => reject(new Error('DB ping timeout')), 1500)),
      ]);
      return { ready: true, database: 'connected' };
    } catch {
      throw new ServiceUnavailableException('Database not ready');
    }
  }

  @Get('platform-status')
  @ApiOperation({ summary: 'Public platform name and maintenance mode notice status' })
  async platformStatus() {
    const defaults = {
      platformName: 'PromptToInvoice',
      maintenanceMode: false,
      maintenanceMessage:
        'Scheduled maintenance is currently in progress. Please save your work; some features may be temporarily unavailable.',
      updatedAt: null as string | null,
    };
    if (process.env.SKIP_DB_CONNECT === 'true') {
      return defaults;
    }
    try {
      const latest = await this.prisma.auditLog.findFirst({
        where: { action: 'ADMIN_PLATFORM_SETTINGS_UPDATED', resourceType: 'PlatformSettings' },
        orderBy: { createdAt: 'desc' },
      });
      if (!latest?.metadata || typeof latest.metadata !== 'object') {
        return defaults;
      }
      const meta = latest.metadata as Record<string, unknown>;
      return {
        platformName:
          typeof meta.platformName === 'string' && meta.platformName.trim()
            ? meta.platformName.trim()
            : defaults.platformName,
        maintenanceMode: Boolean(meta.maintenanceMode),
        maintenanceMessage:
          typeof meta.maintenanceMessage === 'string' && meta.maintenanceMessage.trim()
            ? meta.maintenanceMessage.trim()
            : defaults.maintenanceMessage,
        updatedAt: latest.createdAt.toISOString(),
      };
    } catch {
      return defaults;
    }
  }
}
