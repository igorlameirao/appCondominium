using System.Net;
using System.Net.Sockets;
using Microsoft.Extensions.Configuration;
using MySqlConnector;
using Renci.SshNet;

namespace AppCondominium.Infrastructure.Persistence;

/// <summary>
/// Encaminha o MySQL por SSH, como o Workbench faz com o bastion e a chave .pem.
/// </summary>
public sealed class SshMySqlTunnel : IDisposable
{
    private readonly SshClient _client;
    private readonly ForwardedPortLocal _forward;

    private SshMySqlTunnel(SshClient client, ForwardedPortLocal forward)
    {
        _client = client;
        _forward = forward;
    }

    public uint LocalPort => _forward.BoundPort;

    /// <summary>
    /// Resolve túnel SSH + connection string efetiva.
    /// Se a connection string usa loopback (Workbench local) e não há <c>Database:Ssh:MySqlHost</c>,
    /// não abre túnel automático (evita encaminhar para 127.0.0.1 no bastion).
    /// </summary>
    public static (SshMySqlTunnel? Tunnel, MySqlConnectionStringBuilder Builder) ResolveConnection(
        IConfiguration config,
        string connectionString)
    {
        var csb = new MySqlConnectionStringBuilder(connectionString);
        var sshHost = config["Database:Ssh:Host"];
        if (string.IsNullOrWhiteSpace(sshHost))
            return (null, csb);

        var mysqlHost = csb.Server;
        var mysqlPort = (uint)csb.Port;
        if (EhLoopback(mysqlHost))
        {
            var destinoRemoto = config["Database:Ssh:MySqlHost"]?.Trim();
            if (string.IsNullOrWhiteSpace(destinoRemoto))
                return (null, csb);

            mysqlHost = destinoRemoto;
            var portaRemota = config.GetValue<uint?>("Database:Ssh:MySqlPort");
            if (portaRemota is > 0)
                mysqlPort = portaRemota.Value;
        }

        var tunnel = StartIfConfigured(config, mysqlHost, mysqlPort);
        if (tunnel == null)
            return (null, csb);

        csb.Server = "127.0.0.1";
        csb.Port = tunnel.LocalPort;
        return (tunnel, csb);
    }

    private static bool EhLoopback(string host) =>
        string.Equals(host, "127.0.0.1", StringComparison.OrdinalIgnoreCase)
        || string.Equals(host, "localhost", StringComparison.OrdinalIgnoreCase)
        || string.Equals(host, "::1", StringComparison.OrdinalIgnoreCase);

    public static SshMySqlTunnel? StartIfConfigured(IConfiguration config, string mysqlHost, uint mysqlPort)
    {
        var sshHost = config["Database:Ssh:Host"];
        if (string.IsNullOrWhiteSpace(sshHost))
            return null;

        var sshPort = config.GetValue("Database:Ssh:Port", 22);
        var sshUser = config["Database:Ssh:Username"];
        var keyFile = config["Database:Ssh:KeyFile"];
        if (string.IsNullOrWhiteSpace(sshUser) || string.IsNullOrWhiteSpace(keyFile))
        {
            throw new InvalidOperationException(
                "Database:Ssh:Host está definido, mas Username ou KeyFile não foi configurado.");
        }

        if (!File.Exists(keyFile))
            throw new InvalidOperationException($"Chave SSH não encontrada: {keyFile}");

        var client = new SshClient(sshHost, sshPort, sshUser, new PrivateKeyFile(keyFile))
        {
            KeepAliveInterval = TimeSpan.FromSeconds(30)
        };
        client.HostKeyReceived += (_, e) => e.CanTrust = true;
        client.Connect();

        var forward = new ForwardedPortLocal("127.0.0.1", ReserveLoopbackPort(), mysqlHost, mysqlPort);
        client.AddForwardedPort(forward);
        forward.Start();
        return new SshMySqlTunnel(client, forward);
    }

    public void Dispose()
    {
        try
        {
            if (_forward.IsStarted)
                _forward.Stop();
        }
        catch (Exception)
        {
            // O processo está encerrando.
        }

        try
        {
            if (_client.IsConnected)
                _client.Disconnect();
        }
        catch (Exception)
        {
            // O processo está encerrando.
        }

        _client.Dispose();
    }

    private static uint ReserveLoopbackPort()
    {
        var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        var port = (uint)((IPEndPoint)listener.LocalEndpoint).Port;
        listener.Stop();
        return port;
    }
}
