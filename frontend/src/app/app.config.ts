import { APP_INITIALIZER, ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, UrlSerializer } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { MAT_DATE_LOCALE, provideNativeDateAdapter } from '@angular/material/core';
import { routes } from './app.routes';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { sessionErrorInterceptor } from './core/interceptors/session-error.interceptor';
import { AuthService } from './core/services/auth.service';
import { TenantHostService } from './core/services/tenant-host.service';
import { TenantUrlSerializer } from './core/tenancy/tenant-url.serializer';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    { provide: UrlSerializer, useClass: TenantUrlSerializer },
    provideHttpClient(withInterceptors([sessionErrorInterceptor, authInterceptor])),
    {
      provide: APP_INITIALIZER,
      multi: true,
      useFactory: (tenantHost: TenantHostService) => () => tenantHost.init(),
      deps: [TenantHostService]
    },
    {
      provide: APP_INITIALIZER,
      multi: true,
      useFactory: (auth: AuthService) => () => {
        auth.inicializarSessaoPersistida();
      },
      deps: [AuthService]
    },
    provideAnimationsAsync(),
    provideNativeDateAdapter(),
    { provide: MAT_DATE_LOCALE, useValue: 'pt-BR' }
  ]
};