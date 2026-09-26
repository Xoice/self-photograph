import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { existsSync, unlinkSync } from 'fs';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';

/**
 * 上传路由专用：DTO 校验等在进入 service 之前失败时，
 * multer 已经把文件写到磁盘，service 的清理逻辑不会执行。
 * 拦截器在错误通道上删除已落盘的文件，然后原样向上抛给全局异常过滤器。
 */
@Injectable()
export class UploadCleanupInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      catchError((err: unknown) => {
        const request = context.switchToHttp().getRequest();
        const file = request?.file as Express.Multer.File | undefined;
        if (file?.path && existsSync(file.path)) {
          try {
            unlinkSync(file.path);
          } catch {
            // 清理失败不影响错误响应
          }
        }
        return throwError(() => err);
      }),
    );
  }
}
