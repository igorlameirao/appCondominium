import { Observable, of, shareReplay, map, catchError, throwError } from 'rxjs';

/** Cache de blob URLs de anexos de Chamados — evita downloads redundantes (miniatura + visualizador). */
export class ChamadoAnexoBlobCache {
  private readonly urls = new Map<number, string>();
  private readonly inflight = new Map<number, Observable<string>>();
  private readonly falhas = new Set<number>();

  peek(idAnexo: number): string | null {
    return this.urls.get(idAnexo) ?? null;
  }

  falhou(idAnexo: number): boolean {
    return this.falhas.has(idAnexo);
  }

  obter(idAnexo: number, baixar: (id: number) => Observable<Blob>): Observable<string> {
    const cached = this.urls.get(idAnexo);
    if (cached) {
      return of(cached);
    }

    let req = this.inflight.get(idAnexo);
    if (!req) {
      req = baixar(idAnexo).pipe(
        map(blob => {
          const url = URL.createObjectURL(blob);
          this.urls.set(idAnexo, url);
          this.falhas.delete(idAnexo);
          this.inflight.delete(idAnexo);
          return url;
        }),
        catchError(err => {
          this.falhas.add(idAnexo);
          this.inflight.delete(idAnexo);
          return throwError(() => err);
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
      this.inflight.set(idAnexo, req);
    }
    return req;
  }

  liberar(): void {
    for (const url of this.urls.values()) {
      URL.revokeObjectURL(url);
    }
    this.urls.clear();
    this.inflight.clear();
    this.falhas.clear();
  }
}
