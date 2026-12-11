/** Rótulos em português derivados do symbol_code MET Norway (sem inventar medições). */
export function condicaoDeSimboloMet(codigo: string | null | undefined): string | null {
  const c = (codigo ?? '').toLowerCase();
  if (!c) return null;

  if (c.includes('clearsky')) return c.includes('_night') || c.includes('night') ? 'Céu limpo' : 'Céu limpo';
  if (c.includes('fair')) return 'Parcialmente nublado';
  if (c.includes('partlycloudy')) return 'Parcialmente nublado';
  if (c.includes('cloudy')) return 'Nublado';
  if (c.includes('rain') && c.includes('heavy')) return 'Chuva forte';
  if (c.includes('rain')) return 'Chuva';
  if (c.includes('sleet')) return 'Chuva com granizo';
  if (c.includes('snow')) return 'Neve';
  if (c.includes('fog')) return 'Neblina';
  if (c.includes('thunder')) return 'Tempestade';

  return null;
}