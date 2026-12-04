import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { rotaHttpAutenticada } from '../utils/auth-http.util';

/** 401 em rota autenticada encerra a sessão de forma centralizada; 403 mantém a sessão. */
export const sessionErrorInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  return next(req).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401 && rotaHttpAutenticada(req.url)) {
        auth.encerrarSessaoPorExpiracao();
      }
      return throwError(() => err);
    })
  );
};