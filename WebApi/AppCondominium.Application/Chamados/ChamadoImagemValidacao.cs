using AppCondominium.Application.Storage;

namespace AppCondominium.Application.Chamados;

public static class ChamadoImagemValidacao
{
    public static void ValidarLote(IReadOnlyList<ArquivoChamadoEntrada> arquivos, int anexosJaExistentes)
    {
        if (arquivos is null || arquivos.Count == 0)
            return;

        var total = anexosJaExistentes + arquivos.Count;
        if (total > StorageMedia.ImagemChamadoMaxPorPublicacao)
            throw new InvalidOperationException(
                $"É permitido no máximo {StorageMedia.ImagemChamadoMaxPorPublicacao} imagens por publicação.");

        for (var i = 0; i < arquivos.Count; i++)
            ValidarArquivo(arquivos[i], i + 1);
    }

    public static void ValidarArquivo(ArquivoChamadoEntrada arquivo, int? indice = null)
    {
        if (arquivo.Tamanho <= 0)
            throw new InvalidOperationException(Prefixo(indice) + "Arquivo vazio.");

        if (arquivo.Tamanho > StorageMedia.ImagemChamadoMaxBytes)
            throw new InvalidOperationException(Prefixo(indice) + "Imagem excede o tamanho máximo de 5 MB.");

        if (arquivo.Conteudo is null || !arquivo.Conteudo.CanRead)
            throw new InvalidOperationException(Prefixo(indice) + "Conteúdo do arquivo indisponível.");

        using var ms = new MemoryStream();
        arquivo.Conteudo.CopyTo(ms);
        var bytes = ms.ToArray();

        if (bytes.Length > StorageMedia.ImagemChamadoMaxBytes)
            throw new InvalidOperationException(Prefixo(indice) + "Imagem excede o tamanho máximo de 5 MB.");

        var detectado = StorageMedia.DetectContentType(bytes);
        if (!StorageMedia.ImagensChamado.Contains(detectado))
            throw new InvalidOperationException(Prefixo(indice) + "Formato de imagem não permitido. Use JPG, JPEG, PNG ou WebP.");

        var declarado = StorageMedia.NormalizarContentType(arquivo.ContentType);
        if (!string.IsNullOrEmpty(declarado) && declarado != detectado)
        {
            throw new InvalidOperationException(Prefixo(indice) + "Tipo declarado não confere com o conteúdo do arquivo.");
        }

        arquivo.ContentType = detectado;
        arquivo.Tamanho = bytes.Length;
        arquivo.Conteudo = new MemoryStream(bytes);
    }

    private static string Prefixo(int? indice) =>
        indice is int n ? $"Imagem {n}: " : string.Empty;
}