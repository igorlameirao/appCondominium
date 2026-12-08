// regressao Fila rodada 2
export const template = `
:host .lst-grade { table-layout: fixed; width: 100%; }
<table class="lst-grade" *ngIf="paged?.items?.length">
<th class="lst-col--conteudo">Assunto</th>
<td class="lst-col--conteudo">{{ item.assunto }}</td>
</table>
`;