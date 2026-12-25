import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export const AUDIT_RETENTION_DAYS = 30;

/** Client IP: behind Next's /api proxy the real one is the first X-Forwarded-For entry. shortcut: trusts that header, so it can be spoofed if the backend is exposed directly; set a trusted-proxy rule when it is. */
export function clientIp(req: any): string | null {
  const ip = String(req?.headers?.['x-forwarded-for'] ?? '').split(',')[0].trim() || req?.socket?.remoteAddress || '';
  return ip.replace(/^::ffff:/, '') || null;
}

@Injectable()
export class AuditService implements OnModuleInit {
  private log_ = new Logger(AuditService.name);
  constructor(private prisma: PrismaService) {}

  /** Entries older than 30 days are deleted: once at boot, then every 6 hours. */
  onModuleInit() {
    const purge = () => {
      try {
        if (!process.env.DATABASE_URL) return;
        const before = new Date(Date.now() - AUDIT_RETENTION_DAYS * 86_400_000);
        Promise.resolve(this.prisma.auditLog.deleteMany({ where: { createdAt: { lt: before } } })).catch((e) => this.log_.warn(`purge: ${e.message}`));
      } catch (e) {
        this.log_.warn(`purge: ${(e as Error).message}`);
      }
    };
    purge();
    setInterval(purge, 6 * 3_600_000).unref();
  }

  /** Best-effort and never awaited by callers: a DB hiccup must not fail the action being logged. */
  async log(req: any, action: string, o: { userId?: number | null; target?: string; detail?: object } = {}) {
    if (!process.env.DATABASE_URL) return;
    try {
      await this.prisma.auditLog.create({
        data: {
          userId: o.userId ?? req?.userId ?? null,
          action,
          target: o.target?.slice(0, 300),
          detail: o.detail as any,
          ip: clientIp(req),
          userAgent: String(req?.headers?.['user-agent'] ?? '').slice(0, 300) || null,
        },
      });
    } catch (e) {
      this.log_.warn(`Không ghi được nhật ký "${action}": ${(e as Error).message}`);
    }
  }
}
