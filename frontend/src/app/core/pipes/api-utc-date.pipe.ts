import { Pipe, PipeTransform } from '@angular/core';

/** Normaliza string ISO da API (UTC, com ou sem Z) para Date em horário local do navegador. */
export function parseApiUtcInstant(value: string | null | undefined): Date | null {
  if (value == null || value === '') return null;
  const raw = value.trim();
  const hasOffset = /Z$|[+-]\d{2}:\d{2}$/.test(raw);
  const normalized = hasOffset ? raw : `${raw}Z`;
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d;
}

@Pipe({ name: 'apiUtcDate', standalone: true })
export class ApiUtcDatePipe implements PipeTransform {
  transform(value: string | null | undefined): Date | null {
    return parseApiUtcInstant(value);
  }
}