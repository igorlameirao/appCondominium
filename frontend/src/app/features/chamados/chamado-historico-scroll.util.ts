/**
 * Rola apenas o contêiner interno do histórico até o último evento.
 * Não usa scrollIntoView (evita deslocar a página / ancestrais).
 */
export function rolarHistoricoChamadoAteUltimo(container: HTMLElement | null | undefined): void {
  if (!container) return;
  const max = Math.max(0, container.scrollHeight - container.clientHeight);
  if (max <= 0) return;
  container.scrollTo({ top: max, behavior: 'smooth' });
}
