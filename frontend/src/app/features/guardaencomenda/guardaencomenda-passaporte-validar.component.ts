import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

/** Redireciona para a tela unificada de retirada (evita duplicar validação de passaporte). */
@Component({
  selector: 'app-guardaencomenda-passaporte-validar',
  standalone: true,
  template: '',
})
export class GuardaEncomendaPassaporteValidarComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  ngOnInit(): void {
    this.router.navigate(['/guardaencomenda', 'retirada'], {
      queryParams: { modo: 'passaporte' },
      replaceUrl: true,
    });
  }
}