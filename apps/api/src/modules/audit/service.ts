import type { AuditLogDto } from '@cafe/shared';
import { sanitizeAuditMetadata } from '../../lib/logger.js';
import type {
  AuditRepository,
  CreateAuditLogInput,
  ListAuditLogsQuery,
  ListAuditLogsResult,
} from './repository.js';

export class AuditService {
  constructor(private readonly repo: AuditRepository) {}

  async record(input: CreateAuditLogInput): Promise<AuditLogDto> {
    return this.repo.create({
      ...input,
      metadata: sanitizeAuditMetadata(input.metadata),
    });
  }

  async list(query: ListAuditLogsQuery): Promise<ListAuditLogsResult> {
    return this.repo.list(query);
  }
}
