using AppCondominium.Application.Interfaces;
using AppCondominium.Domain.Entities;
using AppCondominium.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AppCondominium.Infrastructure.Services;

public sealed class PessoaDispositivoPushService : IPessoaDispositivoPushService
{
    private readonly AppDbContext _db;

    public PessoaDispositivoPushService(AppDbContext db) => _db = db;

    public async Task RegistrarOuAtualizarAsync(
        uint idPessoa,
        string instalacaoId,
        string fcmToken,
        string plataforma,
        CancellationToken ct = default)
    {
        instalacaoId = NormalizarInstalacaoId(instalacaoId);
        fcmToken = NormalizarToken(fcmToken);
        plataforma = NormalizarPlataforma(plataforma);
        var agora = DateTime.UtcNow;

        var existente = await _db.PessoaDispositivoPush
            .FirstOrDefaultAsync(d => d.InstalacaoId == instalacaoId, ct);

        if (existente is null)
        {
            _db.PessoaDispositivoPush.Add(new PessoaDispositivoPush
            {
                IdPessoa = idPessoa,
                InstalacaoId = instalacaoId,
                FcmToken = fcmToken,
                Plataforma = plataforma,
                Situacao = PessoaDispositivoPushSituacao.Ativo,
                DataRegistro = agora,
                DataAtualizacao = agora
            });
        }
        else
        {
            var pessoaAnterior = existente.IdPessoa;
            existente.IdPessoa = idPessoa;
            existente.FcmToken = fcmToken;
            existente.Plataforma = plataforma;
            existente.Situacao = PessoaDispositivoPushSituacao.Ativo;
            existente.DataAtualizacao = agora;

            if (pessoaAnterior != idPessoa)
            {
                var outrosDoToken = await _db.PessoaDispositivoPush
                    .Where(d => d.FcmToken == fcmToken && d.IdPessoa == pessoaAnterior && d.IdPessoaDispositivoPush != existente.IdPessoaDispositivoPush)
                    .ToListAsync(ct);
                foreach (var antigo in outrosDoToken)
                {
                    antigo.Situacao = PessoaDispositivoPushSituacao.Inativo;
                    antigo.DataAtualizacao = agora;
                }
            }
        }

        await _db.SaveChangesAsync(ct);
    }

    public async Task DesativarInstalacaoAsync(uint idPessoa, string instalacaoId, CancellationToken ct = default)
    {
        instalacaoId = NormalizarInstalacaoId(instalacaoId);
        var row = await _db.PessoaDispositivoPush
            .FirstOrDefaultAsync(d => d.InstalacaoId == instalacaoId && d.IdPessoa == idPessoa, ct);
        if (row is null)
            return;

        row.Situacao = PessoaDispositivoPushSituacao.Inativo;
        row.DataAtualizacao = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
    }

    private static string NormalizarInstalacaoId(string value)
    {
        if (string.IsNullOrWhiteSpace(value))
            throw new InvalidOperationException("Identificador da instalação é obrigatório.");
        var id = value.Trim();
        if (id.Length > 36)
            throw new InvalidOperationException("Identificador da instalação inválido.");
        return id;
    }

    private static string NormalizarToken(string value)
    {
        if (string.IsNullOrWhiteSpace(value))
            throw new InvalidOperationException("Token FCM é obrigatório.");
        var token = value.Trim();
        if (token.Length > 512)
            throw new InvalidOperationException("Token FCM inválido.");
        return token;
    }

    private static string NormalizarPlataforma(string value)
    {
        if (string.IsNullOrWhiteSpace(value))
            throw new InvalidOperationException("Plataforma é obrigatória.");
        var p = value.Trim();
        if (p.Equals("android", StringComparison.OrdinalIgnoreCase))
            return PessoaDispositivoPushPlataforma.Android;
        if (p.Equals("ios", StringComparison.OrdinalIgnoreCase))
            return PessoaDispositivoPushPlataforma.Ios;
        throw new InvalidOperationException("Plataforma deve ser Android ou iOS.");
    }
}