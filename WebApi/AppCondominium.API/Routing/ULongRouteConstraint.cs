using System.Globalization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace AppCondominium.API.Routing;

/// <summary>Constraint de rota para parâmetros ulong (não incluso no mapa padrão do ASP.NET Core).</summary>
public sealed class ULongRouteConstraint : IRouteConstraint
{
    public bool Match(
        HttpContext? httpContext,
        IRouter? route,
        string routeKey,
        RouteValueDictionary values,
        RouteDirection routeDirection)
    {
        if (!values.TryGetValue(routeKey, out var raw) || raw is null)
            return false;
        if (raw is ulong) return true;
        var text = Convert.ToString(raw, CultureInfo.InvariantCulture);
        return ulong.TryParse(text, NumberStyles.Integer, CultureInfo.InvariantCulture, out _);
    }
}