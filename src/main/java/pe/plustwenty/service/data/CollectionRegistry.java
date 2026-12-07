package pe.plustwenty.service.data;

import java.util.ArrayList;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import pe.plustwenty.model.Auditoria;
import pe.plustwenty.model.Ciclo;
import pe.plustwenty.model.Estudiante;
import pe.plustwenty.model.Matricula;
import pe.plustwenty.model.Notificacion;
import pe.plustwenty.model.Pago;
import pe.plustwenty.model.Pension;
import pe.plustwenty.model.Programa;
import pe.plustwenty.model.Usuario;
import pe.plustwenty.repository.AuditoriaRepository;
import pe.plustwenty.repository.CicloRepository;
import pe.plustwenty.repository.EstudianteRepository;
import pe.plustwenty.repository.MatriculaRepository;
import pe.plustwenty.repository.NotificacionRepository;
import pe.plustwenty.repository.PagoRepository;
import pe.plustwenty.repository.PensionRepository;
import pe.plustwenty.repository.ProgramaRepository;
import pe.plustwenty.repository.UsuarioRepository;
import pe.plustwenty.service.ApiException;

/**
 * Registro central de las colecciones expuestas por la API generica.
 * Evita repetir en varios servicios la relacion nombre -> entidad -> repositorio.
 */
public final class CollectionRegistry {

    public static final List<String> COLLECTIONS = List.of(
            "programas", "ciclos", "estudiantes", "users", "matriculas",
            "pensiones", "pagos", "notificaciones", "auditoria");

    private static final Sort ORDER = Sort.by("orden");

    private final ProgramaRepository programas;
    private final CicloRepository ciclos;
    private final EstudianteRepository estudiantes;
    private final UsuarioRepository usuarios;
    private final MatriculaRepository matriculas;
    private final PensionRepository pensiones;
    private final PagoRepository pagos;
    private final NotificacionRepository notificaciones;
    private final AuditoriaRepository auditorias;

    public CollectionRegistry(ProgramaRepository programas, CicloRepository ciclos,
                              EstudianteRepository estudiantes, UsuarioRepository usuarios,
                              MatriculaRepository matriculas, PensionRepository pensiones,
                              PagoRepository pagos, NotificacionRepository notificaciones,
                              AuditoriaRepository auditorias) {
        this.programas = programas;
        this.ciclos = ciclos;
        this.estudiantes = estudiantes;
        this.usuarios = usuarios;
        this.matriculas = matriculas;
        this.pensiones = pensiones;
        this.pagos = pagos;
        this.notificaciones = notificaciones;
        this.auditorias = auditorias;
    }

    /** Datos visibles para el usuario actual. */
    public List<?> read(String collection, Usuario user) {
        boolean admin = isAdmin(user);
        String studentId = user == null ? null : user.estudianteId;
        return switch (collection) {
            case "programas" -> programas.findAll(ORDER);
            case "ciclos" -> ciclos.findAll(ORDER);
            case "estudiantes" -> {
                if (admin) {
                    yield estudiantes.findAll(ORDER);
                }
                List<Estudiante> own = new ArrayList<>();
                if (studentId != null) {
                    estudiantes.findById(studentId).ifPresent(own::add);
                }
                yield own;
            }
            case "users" -> admin ? usuarios.findAll(ORDER)
                    : (user == null ? List.of() : List.of(user));
            case "matriculas" -> admin ? matriculas.findAll(ORDER)
                    : (studentId == null ? List.of() : matriculas.findByEstudianteId(studentId, ORDER));
            case "pensiones" -> admin ? pensiones.findAll(ORDER)
                    : (studentId == null ? List.of() : pensiones.findByEstudianteId(studentId, ORDER));
            case "pagos" -> admin ? pagos.findAll(ORDER)
                    : (studentId == null ? List.of() : pagos.findByEstudianteId(studentId, ORDER));
            case "notificaciones" -> admin ? notificaciones.findAll(ORDER)
                    : (user == null ? List.of() : notificaciones.findByUserId(user.id, ORDER));
            case "auditoria" -> admin ? auditorias.findTop500ByOrderByOrdenDesc() : List.of();
            default -> throw unknown(collection);
        };
    }

    public Class<?> entityType(String collection) {
        return switch (collection) {
            case "programas" -> Programa.class;
            case "ciclos" -> Ciclo.class;
            case "estudiantes" -> Estudiante.class;
            case "users" -> Usuario.class;
            case "matriculas" -> Matricula.class;
            case "pensiones" -> Pension.class;
            case "pagos" -> Pago.class;
            case "notificaciones" -> Notificacion.class;
            case "auditoria" -> Auditoria.class;
            default -> throw unknown(collection);
        };
    }

    @SuppressWarnings("rawtypes")
    public JpaRepository repository(String collection) {
        return switch (collection) {
            case "programas" -> programas;
            case "ciclos" -> ciclos;
            case "estudiantes" -> estudiantes;
            case "users" -> usuarios;
            case "matriculas" -> matriculas;
            case "pensiones" -> pensiones;
            case "pagos" -> pagos;
            case "notificaciones" -> notificaciones;
            case "auditoria" -> auditorias;
            default -> throw unknown(collection);
        };
    }

    private static boolean isAdmin(Usuario user) {
        return user != null && "admin".equals(user.rol);
    }

    private static ApiException unknown(String collection) {
        return new ApiException(404, "Coleccion desconocida: " + collection);
    }
}
