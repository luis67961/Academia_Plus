package pe.plustwenty.service.data;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.List;
import pe.plustwenty.model.Estudiante;
import pe.plustwenty.model.Notificacion;
import pe.plustwenty.model.Usuario;
import pe.plustwenty.service.ApiException;

/** Reglas de acceso de la API generica, separadas de la persistencia. */
public final class DataAuthorization {

    private static final String NO_PERMISSION = "No tiene permisos para realizar esta accion.";
    private final ObjectMapper mapper;

    public DataAuthorization(ObjectMapper mapper) {
        this.mapper = mapper;
    }

    public boolean isAdmin(Usuario user) {
        return user != null && "admin".equals(user.rol);
    }

    public void authorizeInsert(String collection, Usuario user) {
        requireAuthenticated(user);

        // Estas entidades requieren servicios transaccionales que crean datos
        // relacionados, notificaciones y auditoria. No deben insertarse por el CRUD generico.
        if ("estudiantes".equals(collection) || "matriculas".equals(collection)
                || "auditoria".equals(collection)) {
            throw new ApiException(409,
                    "Esta operacion debe realizarse desde el modulo especializado.");
        }

        if (isAdmin(user)) {
            // Los cobros administrativos se registran mediante /api/pagos/registrar-caja.
            if ("pagos".equals(collection)) {
                throw new ApiException(409,
                        "Los pagos de caja deben registrarse desde el modulo de pagos.");
            }
            return;
        }

        // El usuario solo reporta pagos y genera la confirmacion de su propia operacion.
        if (!("pagos".equals(collection) || "notificaciones".equals(collection))) {
            throw forbidden();
        }
    }

    /**
     * Reduce el patch a los campos que el usuario puede modificar.
     * El administrador conserva el patch completo.
     */
    public void restrictUpdate(String collection, String id, Object current,
                               ObjectNode patch, Usuario user) {
        requireAuthenticated(user);
        if (isAdmin(user)) {
            return;
        }

        ObjectNode allowed = mapper.createObjectNode();
        switch (collection) {
            case "estudiantes" -> restrictStudent(id, current, patch, user, allowed);
            case "users" -> {
                if (!id.equals(user.id)) {
                    throw forbidden();
                }
                copyIfPresent(patch, allowed, "email");
            }
            case "notificaciones" -> {
                Notificacion notification = (Notificacion) current;
                if (!user.id.equals(notification.userId)) {
                    throw forbidden();
                }
                copyIfPresent(patch, allowed, "leida");
            }
            default -> throw forbidden();
        }
        patch.removeAll();
        patch.setAll(allowed);
    }

    private void restrictStudent(String id, Object current, ObjectNode patch,
                                 Usuario user, ObjectNode allowed) {
        if (user.estudianteId == null || !user.estudianteId.equals(id)) {
            throw forbidden();
        }
        for (String field : List.of("telefono", "email", "direccion")) {
            copyIfPresent(patch, allowed, field);
        }
        JsonNode guardianPatch = patch.get("apoderado");
        if (guardianPatch != null && guardianPatch.has("telefono")) {
            Estudiante student = (Estudiante) current;
            ObjectNode merged = student.apoderado == null
                    ? mapper.createObjectNode()
                    : mapper.valueToTree(student.apoderado);
            merged.set("telefono", guardianPatch.get("telefono"));
            allowed.set("apoderado", merged);
        }
    }

    private static void copyIfPresent(ObjectNode source, ObjectNode target, String field) {
        if (source.has(field)) {
            target.set(field, source.get(field));
        }
    }

    private static void requireAuthenticated(Usuario user) {
        if (user == null) {
            throw new ApiException(401, "Debe iniciar sesion.");
        }
    }

    private static ApiException forbidden() {
        return new ApiException(403, NO_PERMISSION);
    }
}
