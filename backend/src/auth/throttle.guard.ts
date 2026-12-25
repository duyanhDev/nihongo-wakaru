import { Injectable } from '@nestjs/common';
import { ThrottlerException, ThrottlerGuard } from '@nestjs/throttler';
import { clientIp } from '../audit/audit.service';

/** Limits by real client IP (behind Next's proxy req.ip is the proxy, the same for everyone). shortcut: per IP only, so one IP guessing many accounts is capped but a botnet is not; add a per-username counter if that shows up in the audit log. */
@Injectable()
export class AuthThrottleGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>) {
    return clientIp(req) ?? 'unknown';
  }

  protected async throwThrottlingException(): Promise<void> {
    throw new ThrottlerException('Thử quá nhiều lần, vui lòng đợi vài phút rồi thử lại.');
  }
}
