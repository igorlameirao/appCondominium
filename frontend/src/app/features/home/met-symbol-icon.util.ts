/** Mapeia symbol_code MET Norway para ícones internos (sem inventar condição). */
export function iconeDeSimboloMet(codigo: string | null | undefined): string {
  const c = (codigo ?? '').toLowerCase();
  if (c.includes('clearsky') && (c.includes('night') || c.includes('_night'))) return 'moon';
  if (c.includes('clearsky') || c.includes('fair')) return 'sun';
  if (c.includes('partlycloudy') && (c.includes('night') || c.includes('_night'))) return 'cloud-moon';
  if (c.includes('rain') || c.includes('sleet') || c.includes('snow')) return 'cloud-rain';
  if (c.includes('cloud') || c.includes('fog')) return 'cloud';
  return 'cloud';
}