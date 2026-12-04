namespace AppCondominium.Application.Interfaces;

public interface IPassaporteCredencialProtector
{
    string Protect(string plainCredencial);
    string Unprotect(string protectedPayload);
}