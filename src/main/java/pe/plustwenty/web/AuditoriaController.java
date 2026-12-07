package pe.plustwenty.web;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pe.plustwenty.config.AuthInterceptor;
import pe.plustwenty.model.Usuario;
import pe.plustwenty.service.ApiException;
import pe.plustwenty.service.EventoService;

/** Registra acciones administrativas usando la identidad de la sesion activa. */
@RestController
@RequestMapping("/api/auditoria")
public class AuditoriaController {

    public record RegistroAuditoria(String accion, String modulo, String motivo) {
    }

    private final EventoService eventos;

    public AuditoriaController(EventoService eventos) {
        this.eventos = eventos;
    }

    @PostMapping
    public Map<String, Object> registrar(@RequestBody RegistroAuditoria body,
                                         HttpServletRequest request) {
        Usuario admin = (Usuario) request.getAttribute(AuthInterceptor.ATTR_ME);
        if (admin == null || !"admin".equals(admin.rol)) {
            throw new ApiException(403, "No tiene permisos para registrar auditoria.");
        }
        String accion = limpiar(body == null ? null : body.accion(), 240, "La accion es obligatoria.");
        String modulo = limpiar(body == null ? null : body.modulo(), 100, "El modulo es obligatorio.");
        String motivo = body == null || body.motivo() == null ? "" : body.motivo().trim();
        if (motivo.length() > 1000) {
            throw new ApiException(400, "El detalle de auditoria es demasiado extenso.");
        }
        eventos.auditar(admin, accion, modulo, motivo);
        return Map.of("ok", true);
    }

    private static String limpiar(String valor, int maximo, String mensajeVacio) {
        String resultado = valor == null ? "" : valor.trim();
        if (resultado.isEmpty()) {
            throw new ApiException(400, mensajeVacio);
        }
        if (resultado.length() > maximo) {
            throw new ApiException(400, "El texto supera el limite permitido.");
        }
        return resultado;
    }
}
