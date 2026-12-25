import { ArgumentsHost, Catch, ServiceUnavailableException } from "@nestjs/common";
import { BaseExceptionFilter } from "@nestjs/core";

// Prisma: P1001 can't reach, P1002 timeout, P1008 op timeout, P1017 connection closed.
const DOWN = new Set(["P1001", "P1002", "P1008", "P1017"]);

/** A DB that cannot be reached is a 503 with a readable message, not a 500 with a stack trace. */
@Catch()
export class DbUnavailableFilter extends BaseExceptionFilter {
  catch(e: any, host: ArgumentsHost) {
    const down = e?.name === "PrismaClientInitializationError" || DOWN.has(e?.code);
    if (!down) return super.catch(e, host);
    console.warn("[db] unreachable:", String(e.message).split("\n").pop());
    super.catch(new ServiceUnavailableException("Không kết nối được cơ sở dữ liệu, vui lòng thử lại sau ít giây."), host);
  }
}
