using EMS.API.Models;

namespace EMS.API.Services;

public interface ITokenService
{
    string GenerateToken(ApplicationUser user, string role);
    DateTime GetTokenExpiration();
}
