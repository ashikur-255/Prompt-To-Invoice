import { HealthController } from './health.controller';
import { PrismaService } from '../database/prisma.service';

describe('HealthController', () => {
  it('returns ok status when database query succeeds', async () => {
    const mockPrisma = {
      $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
    } as unknown as PrismaService;

    const controller = new HealthController(mockPrisma);
    const result = await controller.check();

    expect(result.status).toBe('ok');
    expect(result.service).toBe('prompttoinvoice-api');
    expect(result.database).toBe('connected');
    expect(typeof result.uptimeSeconds).toBe('number');
  });

  it('returns disconnected database status when query fails', async () => {
    const mockPrisma = {
      $queryRaw: jest.fn().mockRejectedValue(new Error('Connection refused')),
    } as unknown as PrismaService;

    const controller = new HealthController(mockPrisma);
    const result = await controller.check();

    expect(result.status).toBe('ok');
    expect(result.database).toBe('disconnected');
  });
});
