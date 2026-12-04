using AppCondominium.Application.DTOs;
using AppCondominium.Application.Interfaces;
using AppCondominium.Application.Storage;
using AppCondominium.Domain.Entities;
using AppCondominium.Domain.Vinculos;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Services;

public class ColaboradorService : IColaboradorService
{
    public const string CtpsArquivoLegadoId = "legado";
    private const char CtpsNomeSeparador = '~';

    private readonly AppDbContext _db;
    private readonly ICondominioContext _tenant;
    private readonly IArquivoStorage _arquivos;
    private readonly IObjectStorage _objectStorage;
    private readonly StorageObjectKeyBuilder _chaves;

    public ColaboradorService(
        AppDbContext db,
        ICondominioContext tenant,
        IArquivoStorage arquivos,
        IObjectStorage objectStorage,
        StorageObjectKeyBuilder chaves)
    {
        _db = db;
        _tenant = tenant;
        _arquivos = arquivos;
        _objectStorage = objectStorage;
        _chaves = chaves;
    }

    public async Task<ColaboradorConsultaDto> ConsultarAsync(uint idPessoa, CancellationToken ct = default)
    {
        var tenantId = _tenant.RequireTenantId();
        var rows = await _db.Colaborador.AsNoTracking()
            .Where(c => c.IdPessoa == idPessoa && c.IdCondominio == tenantId)
            .OrderByDescending(c => c.DataAdmissao)
            .ToListAsync(ct);
        var funcoes = await _db.FuncaoColaborador.AsNoTracking().ToListAsync(ct);
        var nomes = funcoes.ToDictionary(f => f.IdFuncaoColaborador!.Value, f => f.Descricao ?? "");

        var temArquivo = await TemAlgumArquivoCtpsAsync(tenantId, idPessoa, ct);
        var itens = new List<ColaboradorItemDto>();
        foreach (var row in rows)
        {
            itens.Add(Map(row, nomes, temArquivo && row.DataDesligamento is null));
        }

        return new ColaboradorConsultaDto
        {
            Ativo = itens.FirstOrDefault(i => i.Ativo),
            Historico = itens.Where(i => !i.Ativo).ToList()
        };
    }

    public async Task<IReadOnlyList<ColaboradorCtpsArquivoDto>> ListarArquivosCtpsAsync(uint idPessoa, CancellationToken ct = default)
    {
        var tenantId = _tenant.RequireTenantId();
        await ValidarPessoaFisicaAsync(idPessoa, ct);
        return await ListarArquivosCtpsInternoAsync(tenantId, idPessoa, ct);
    }

    public async Task<string> IncluirArquivoCtpsAsync(
        uint idPessoa, Stream conteudo, string nomeArquivo, string? contentType, CancellationToken ct = default)
    {
        var tenantId = _tenant.RequireTenantId();
        await ValidarPessoaFisicaAsync(idPessoa, ct);
        if (conteudo.CanSeek && conteudo.Length > StorageMedia.DocumentoMaxBytes)
            throw new InvalidOperationException("Arquivo da CTPS maior que o limite.");
        await using var buffer = new MemoryStream();
        await conteudo.CopyToAsync(buffer, ct);
        if (buffer.Length == 0 || buffer.Length > StorageMedia.DocumentoMaxBytes)
            throw new InvalidOperationException("Arquivo da CTPS inválido ou maior que o limite.");
        var bytes = buffer.ToArray();
        var tipo = string.IsNullOrWhiteSpace(contentType)
            ? StorageMedia.DetectContentType(bytes)
            : contentType.Trim();
        if (!StorageMedia.Documentos.Contains(tipo))
            throw new InvalidOperationException("A CTPS deve ser PDF, JPEG ou PNG.");

        var docId = Guid.NewGuid().ToString("N");
        var nome = SanitizarNomeArquivo(nomeArquivo);
        var ext = StorageMedia.ExtensionFor(tipo);
        var prefix = _chaves.CtpsColaboradorDocumentosPrefix(tenantId, idPessoa);
        var chave = $"{prefix}{docId}{CtpsNomeSeparador}{Uri.EscapeDataString(nome)}.{ext}";
        await using var stream = new MemoryStream(bytes);
        await _objectStorage.PutAsync(chave, stream, tipo, ct);
        return docId;
    }

    public async Task ExcluirArquivoCtpsAsync(uint idPessoa, string docId, CancellationToken ct = default)
    {
        var tenantId = _tenant.RequireTenantId();
        await ValidarPessoaFisicaAsync(idPessoa, ct);
        if (string.Equals(docId, CtpsArquivoLegadoId, StringComparison.OrdinalIgnoreCase))
        {
            await _arquivos.ExcluirAsync(_chaves.CtpsColaborador(tenantId, idPessoa), ct);
            return;
        }

        var prefix = _chaves.CtpsColaboradorDocumentosPrefix(tenantId, idPessoa);
        var chaves = await _objectStorage.ListKeysAsync(prefix, ct);
        foreach (var chave in chaves.Where(k => ExtrairDocId(k, prefix) == docId))
            await _objectStorage.DeleteAsync(chave, ct);
    }

    public async Task<uint> GravarAsync(
        uint idPessoa, PessoaContextoGravacaoRequest request, byte tipoColaborador, bool arquivoObrigatorioSeNovo, CancellationToken ct = default)
    {
        var tenantId = _tenant.RequireTenantId();
        await ValidarPessoaFisicaAsync(idPessoa, ct);
        if (request.DataAdmissao is null)
            throw new InvalidOperationException("Data de admissão é obrigatória.");
        if (string.IsNullOrWhiteSpace(request.Ctps))
            throw new InvalidOperationException("CTPS é obrigatória.");
        if (request.IdFuncaoColaborador is null or 0)
            throw new InvalidOperationException("Função de colaborador é obrigatória.");
        var funcaoOk = await _db.FuncaoColaborador.AnyAsync(f => f.IdFuncaoColaborador == request.IdFuncaoColaborador, ct);
        if (!funcaoOk)
            throw new InvalidOperationException("Função de colaborador inexistente.");

        var ativo = await _db.Colaborador
            .FirstOrDefaultAsync(c => c.IdPessoa == idPessoa && c.IdCondominio == tenantId && c.DataDesligamento == null, ct);

        if (ativo is not null && arquivoObrigatorioSeNovo)
            throw new InvalidOperationException("Colaborador(a) já cadastrado(a)");

        if (ativo is null && !await TemAlgumArquivoCtpsAsync(tenantId, idPessoa, ct)
            && string.IsNullOrWhiteSpace(request.CtpsArquivoBase64))
            throw new InvalidOperationException("O envio do arquivo da CTPS é obrigatório.");

        if (ativo is null)
        {
            ativo = new Colaborador
            {
                IdPessoa = idPessoa,
                IdCondominio = tenantId,
                DataAdmissao = request.DataAdmissao,
                DataDesligamento = request.DataDesligamento,
                CTPS = request.Ctps.Trim(),
                TipoColaborador = tipoColaborador,
                IdFuncaoColaborador = request.IdFuncaoColaborador
            };
            _db.Colaborador.Add(ativo);
        }
        else
        {
            ativo.DataAdmissao = request.DataAdmissao;
            ativo.DataDesligamento = request.DataDesligamento;
            ativo.CTPS = request.Ctps.Trim();
            ativo.TipoColaborador = tipoColaborador;
            ativo.IdFuncaoColaborador = request.IdFuncaoColaborador;
        }

        await _db.SaveChangesAsync(ct);

        if (!string.IsNullOrWhiteSpace(request.CtpsArquivoBase64))
        {
            var bytes = Decode(request.CtpsArquivoBase64);
            await using var stream = new MemoryStream(bytes);
            var nome = string.IsNullOrWhiteSpace(request.CtpsContentType) ? "ctps.pdf" : "ctps-anexo";
            await IncluirArquivoCtpsAsync(idPessoa, stream, nome, request.CtpsContentType, ct);
        }
        else if (arquivoObrigatorioSeNovo && !await TemAlgumArquivoCtpsAsync(tenantId, idPessoa, ct))
            throw new InvalidOperationException("O envio do arquivo da CTPS é obrigatório.");

        return ativo.IdColaborador!.Value;
    }

    private async Task<bool> TemAlgumArquivoCtpsAsync(uint tenantId, uint idPessoa, CancellationToken ct)
    {
        var lista = await ListarArquivosCtpsInternoAsync(tenantId, idPessoa, ct);
        return lista.Count > 0;
    }

    private async Task<IReadOnlyList<ColaboradorCtpsArquivoDto>> ListarArquivosCtpsInternoAsync(
        uint tenantId, uint idPessoa, CancellationToken ct)
    {
        var itens = new List<ColaboradorCtpsArquivoDto>();
        var prefix = _chaves.CtpsColaboradorDocumentosPrefix(tenantId, idPessoa);
        var chaves = await _objectStorage.ListKeysAsync(prefix, ct);
        foreach (var chave in chaves.OrderBy(c => c, StringComparer.Ordinal))
        {
            var docId = ExtrairDocId(chave, prefix);
            if (docId is null) continue;
            itens.Add(new ColaboradorCtpsArquivoDto
            {
                Id = docId,
                NomeArquivo = ExtrairNomeArquivo(chave, prefix, docId),
                ContentType = StorageMedia.DetectContentTypeFromKey(chave)
            });
        }

        try
        {
            if (await _arquivos.ExisteAsync(_chaves.CtpsColaborador(tenantId, idPessoa), ct))
            {
                itens.Insert(0, new ColaboradorCtpsArquivoDto
                {
                    Id = CtpsArquivoLegadoId,
                    NomeArquivo = "CTPS (arquivo anterior)",
                    ContentType = null
                });
            }
        }
        catch
        {
            // Storage indisponível — ignora legado.
        }

        return itens;
    }

    private static string? ExtrairDocId(string chave, string prefix)
    {
        if (!chave.StartsWith(prefix, StringComparison.Ordinal)) return null;
        var nome = chave[prefix.Length..];
        var ponto = nome.LastIndexOf('.');
        if (ponto <= 0) return null;
        var semExt = nome[..ponto];
        var sep = semExt.IndexOf(CtpsNomeSeparador);
        return sep > 0 ? semExt[..sep] : semExt;
    }

    private static string ExtrairNomeArquivo(string chave, string prefix, string docId)
    {
        if (!chave.StartsWith(prefix, StringComparison.Ordinal)) return docId;
        var nome = chave[prefix.Length..];
        var ponto = nome.LastIndexOf('.');
        if (ponto <= 0) return nome;
        var semExt = nome[..ponto];
        var sep = semExt.IndexOf(CtpsNomeSeparador);
        if (sep < 0 || sep + 1 >= semExt.Length) return semExt;
        var codificado = semExt[(sep + 1)..];
        try
        {
            return Uri.UnescapeDataString(codificado);
        }
        catch
        {
            return codificado;
        }
    }

    private static string SanitizarNomeArquivo(string? nome)
    {
        var texto = Path.GetFileName((nome ?? "documento").Trim());
        if (string.IsNullOrEmpty(texto)) texto = "documento";
        if (texto.Length > 120) texto = texto[..120];
        return texto;
    }

    private async Task ValidarPessoaFisicaAsync(uint idPessoa, CancellationToken ct)
    {
        var pf = await _db.Pessoafisica.IgnoreQueryFilters().AnyAsync(p => p.IdPessoa == idPessoa, ct);
        if (!pf)
            throw new InvalidOperationException("O colaborador é a especialização de uma pessoa física.");
    }

    private static ColaboradorItemDto Map(Colaborador row, Dictionary<uint, string> funcoes, bool temArquivo) => new()
    {
        IdColaborador = row.IdColaborador,
        IdPessoa = row.IdPessoa ?? 0,
        DataAdmissao = row.DataAdmissao,
        DataDesligamento = row.DataDesligamento,
        Ctps = row.CTPS,
        TipoColaborador = row.TipoColaborador,
        IdFuncaoColaborador = row.IdFuncaoColaborador,
        FuncaoDescricao = row.IdFuncaoColaborador is uint id ? funcoes.GetValueOrDefault(id) : null,
        Ativo = row.DataDesligamento is null,
        PossuiArquivoCtps = temArquivo
    };

    private static byte[] Decode(string base64)
    {
        var payload = base64.Trim();
        var comma = payload.IndexOf(',');
        if (payload.StartsWith("data:", StringComparison.OrdinalIgnoreCase) && comma >= 0)
            payload = payload[(comma + 1)..];
        var bytes = Convert.FromBase64String(payload);
        if (bytes.Length == 0 || bytes.Length > StorageMedia.DocumentoMaxBytes)
            throw new InvalidOperationException("Arquivo da CTPS inválido ou maior que o limite.");
        var contentType = StorageMedia.DetectContentType(bytes);
        if (!StorageMedia.Documentos.Contains(contentType))
            throw new InvalidOperationException("A CTPS deve ser PDF, JPEG ou PNG.");
        return bytes;
    }
}