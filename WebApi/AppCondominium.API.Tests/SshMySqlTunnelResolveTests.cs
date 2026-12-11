using AppCondominium.Infrastructure.Persistence;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace AppCondominium.API.Tests;

public class SshMySqlTunnelResolveTests
{
    [Fact]
    public void ResolveConnection_loopback_sem_MySqlHost_preserva_tunel_local()
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] =
                    "Server=127.0.0.1;Port=3307;Database=condominium;User=u;Password=p",
                ["Database:Ssh:Host"] = "bastion.example.com",
                ["Database:Ssh:Username"] = "ec2-user",
                ["Database:Ssh:KeyFile"] = "C:\\inexistente.pem",
            })
            .Build();

        var cs = config.GetConnectionString("DefaultConnection")!;
        var (tunnel, csb) = SshMySqlTunnel.ResolveConnection(config, cs);

        Assert.Null(tunnel);
        Assert.Equal("127.0.0.1", csb.Server);
        Assert.Equal(3307u, csb.Port);
    }
}