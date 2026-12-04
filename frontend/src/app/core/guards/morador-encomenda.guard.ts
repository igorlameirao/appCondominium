import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AuthService } from '../services/auth.service';

/** Exige ao menos uma unidade com IdVinculo de morador (minhas-unidades). */
export const moradorEncomendaGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isLoggedIn) return router.createUrlTree(['/login']);

  return auth.listarMinhasUnidades().pipe(
    map(unidades => {
      const ok = unidades.some(u => u.idVinculo != null && u.idVinculo > 0);
      return ok ? true : router.createUrlTree(['/inicio']);
    }),
    catchError(() => of(router.createUrlTree(['/inicio']))),
  );
};