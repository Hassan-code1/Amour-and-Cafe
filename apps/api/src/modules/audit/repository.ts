import type { AuditLogDto } from '@cafe/shared';
import type { Prisma, PrismaClient } from '@prisma/client';

export interface CreateAuditLogInput {
  actorUserId: string | null;
  action: string;
  targetType: string;
  targetId: string;
  metadata: Record<string, unknown>;
}

export interface ListAuditLogsQuery {
  page: number;
  pageSize: number;
}

export interface ListAuditLogsResult {
  items: AuditLogDto[];
  total: number;
}

export interface AuditRepository {
  create(input: CreateAuditLogInput): Promise<AuditLogDto>;
  list(query: ListAuditLogsQuery): Promise<ListAuditLogsResult>;
}

function toAuditLogDto(row: {
  id: string;
  actorUserId: string | null;
  action: string;
  targetType: string;
  targetId: string;
  metadata: unknown;
  createdAt: Date;
}): AuditLogDto {
  const metadata =
    row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
      ? (row.metadata as Record<string, unknown>)
      : {};

  return {
    id: row.id,
    actorUserId: row.actorUserId,
    action: row.action,
    targetType: row.targetType,
    targetId: row.targetId,
    metadata,
    createdAt: row.createdAt.toISOString(),
  };
}

export class PrismaAuditRepository implements AuditRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(input: CreateAuditLogInput): Promise<AuditLogDto> {
    const row = await this.prisma.auditLog.create({
      data: {
        actorUserId: input.actorUserId,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId,
        metadata: input.metadata as Prisma.InputJsonValue,
      },
    });
    return toAuditLogDto(row);
  }

  async list(query: ListAuditLogsQuery): Promise<ListAuditLogsResult> {
    const skip = (query.page - 1) * query.pageSize;
    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.pageSize,
      }),
      this.prisma.auditLog.count(),
    ]);

    return {
      items: rows.map(toAuditLogDto),
      total,
    };
  }
}
