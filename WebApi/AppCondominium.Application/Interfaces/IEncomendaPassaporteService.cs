using AppCondominium.Application.Encomendas;

namespace AppCondominium.Application.Interfaces;

public interface IEncomendaPassaporteService
{
  Task<PassaporteRetiradaEmitidoDto> EmitirAsync(EmitirPassaporteRetiradaRequest request, uint idPessoaEmissor, CancellationToken ct = default);
  Task<PassaporteRetiradaEmitidoDto> ReemitirAsync(ulong idPassaporte, uint idPessoaEmissor, CancellationToken ct = default);
  Task CancelarAsync(ulong idPassaporte, uint idPessoaEmissor, CancellationToken ct = default);
  Task<IReadOnlyList<PassaporteRetiradaResumoMoradorDto>> ListarAtivosMoradorAsync(uint idPessoa, CancellationToken ct = default);
  Task<PassaporteRetiradaConsultaMoradorDto> ConsultarMoradorAsync(ulong idPassaporte, uint idPessoa, CancellationToken ct = default);
  Task<PassaporteRetiradaConsultaMoradorDto> ConsultarPorEncomendaMoradorAsync(ulong idGuardaEncomenda, uint idPessoa, CancellationToken ct = default);
  Task<ValidarPassaporteRetiradaResponse> ValidarCredencialPortariaAsync(ValidarPassaporteRetiradaRequest request, uint idPessoaPorteiro, CancellationToken ct = default);
  Task<ConfirmarRetiradaPassaporteResponse> ConfirmarRetiradaPortariaAsync(ConfirmarRetiradaPassaporteRequest request, uint idPessoaPorteiro, CancellationToken ct = default);
}