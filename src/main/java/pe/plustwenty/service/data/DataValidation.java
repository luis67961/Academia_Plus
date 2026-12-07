package pe.plustwenty.service.data;

import java.math.BigDecimal;
import java.util.Locale;
import java.util.Objects;
import java.util.regex.Pattern;
import pe.plustwenty.model.Estudiante;
import pe.plustwenty.model.Notificacion;
import pe.plustwenty.model.Pago;
import pe.plustwenty.model.Pension;
import pe.plustwenty.model.Usuario;
import pe.plustwenty.repository.EstudianteRepository;
import pe.plustwenty.repository.PensionRepository;
import pe.plustwenty.repository.UsuarioRepository;
import pe.plustwenty.service.ApiException;
import pe.plustwenty.service.validation.StudentValidator;

/** Validaciones de negocio utilizadas por el CRUD generico. */
public final class DataValidation {

    private static final Pattern EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$");
    private static final Pattern OPERATION = Pattern.compile("^\\d{6}$");
    private static final Pattern CASH_OPERATION = Pattern.compile("^CAJA-\\d{5,}$");

    private final EstudianteRepository students;
    private final UsuarioRepository users;
    private final PensionRepository pensions;

    public DataValidation(EstudianteRepository students, UsuarioRepository users,
                          PensionRepository pensions) {
        this.students = students;
        this.users = users;
        this.pensions = pensions;
    }

    public void validateInsert(String collection, Object entity, Usuario currentUser) {
        switch (collection) {
            case "estudiantes" -> {
                Estudiante student = (Estudiante) entity;
                validateStudent(student);
                if (students.existsByDni(student.dni)) {
                    throw new ApiException(409,
                            "Ya existe un estudiante registrado con el DNI " + student.dni + ".");
                }
            }
            case "users" -> validateNewUser((Usuario) entity);
            case "pagos" -> validatePayment((Pago) entity, currentUser);
            case "notificaciones" -> validateNotification((Notificacion) entity, currentUser);
            default -> {
                // Las demas entidades tienen reglas en sus servicios especializados.
            }
        }
    }

    public void validateUpdated(Object entity) {
        if (entity instanceof Usuario user) {
            validateUserEmail(user);
            validateRole(user);
        } else if (entity instanceof Estudiante student) {
            validateStudent(student);
        }
    }

    public void validateUserEmail(Usuario user) {
        if (user.email == null || user.email.isBlank()) {
            user.email = null;
            return;
        }
        user.email = user.email.trim().toLowerCase(Locale.ROOT);
        if (user.email.length() > 254 || !EMAIL.matcher(user.email).matches()) {
            throw new ApiException(400, "Indica un correo electronico valido.");
        }
        if (users.findByEmailIgnoreCase(user.email).stream()
                .anyMatch(other -> !Objects.equals(other.id, user.id))) {
            throw new ApiException(409, "Este correo ya esta asociado a otra cuenta.");
        }
    }

    public void validateStudent(Estudiante student) {
        StudentValidator.validate(student);
    }

    private void validateNewUser(Usuario user) {
        validateUserEmail(user);
        if (isBlank(user.username)) {
            throw new ApiException(400, "El nombre de usuario es obligatorio.");
        }
        user.username = user.username.trim();
        if (users.existsByUsernameIgnoreCase(user.username)) {
            throw new ApiException(409, "El nombre de usuario \"" + user.username + "\" ya existe.");
        }
        if (isBlank(user.password)) {
            throw new ApiException(400, "La contrasena es obligatoria.");
        }
        validateRole(user);
    }

    private static void validateRole(Usuario user) {
        if (!("admin".equals(user.rol) || "user".equals(user.rol))) {
            throw new ApiException(400, "Rol de usuario no valido.");
        }
    }

    private void validatePayment(Pago payment, Usuario currentUser) {
        if (payment.monto == null || payment.monto.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ApiException(400, "El monto del pago debe ser mayor a cero.");
        }
        boolean admin = currentUser != null && "admin".equals(currentUser.rol);
        if (!admin) {
            if (currentUser == null || currentUser.estudianteId == null) {
                throw new ApiException(403, "No tiene permisos para realizar esta accion.");
            }
            Pension pension = payment.pensionId == null
                    ? null : pensions.findById(payment.pensionId).orElse(null);
            if (pension == null || !currentUser.estudianteId.equals(pension.estudianteId)) {
                throw new ApiException(403, "La cuota seleccionada no pertenece a su expediente.");
            }
            payment.estudianteId = currentUser.estudianteId;
            payment.estado = "Pendiente";
            payment.registradoPor = "usuario";
            payment.revisadoPor = null;
            payment.fechaRevision = null;
            payment.reciboNumero = null;
            payment.motivoRechazo = "";
            if (!("Yape".equals(payment.metodo) || "Plin".equals(payment.metodo))) {
                throw new ApiException(400, "Metodo de pago no valido.");
            }
        }
        String operation = trimmed(payment.numeroOperacion);
        payment.numeroOperacion = operation;
        if ("Efectivo".equals(payment.metodo)) {
            if (operation == null || !CASH_OPERATION.matcher(operation).matches()) {
                throw new ApiException(400, "El numero de operacion de caja no es valido.");
            }
        } else if (operation == null || !OPERATION.matcher(operation).matches()) {
            throw new ApiException(400,
                    "El numero de operacion debe tener exactamente 6 digitos numericos.");
        }
    }

    private static void validateNotification(Notificacion notification, Usuario currentUser) {
        boolean admin = currentUser != null && "admin".equals(currentUser.rol);
        if (!admin && (currentUser == null || !currentUser.id.equals(notification.userId))) {
            throw new ApiException(403, "No tiene permisos para realizar esta accion.");
        }
    }

    private static String trimmed(String value) {
        return value == null ? null : value.trim();
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
