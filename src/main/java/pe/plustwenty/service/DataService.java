package pe.plustwenty.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pe.plustwenty.model.ComprobantePago;
import pe.plustwenty.model.Estudiante;
import pe.plustwenty.model.Ordenable;
import pe.plustwenty.model.Pago;
import pe.plustwenty.model.Usuario;
import pe.plustwenty.repository.AuditoriaRepository;
import pe.plustwenty.repository.CicloRepository;
import pe.plustwenty.repository.ComprobantePagoRepository;
import pe.plustwenty.repository.EstudianteRepository;
import pe.plustwenty.repository.MatriculaRepository;
import pe.plustwenty.repository.NotificacionRepository;
import pe.plustwenty.repository.PagoRepository;
import pe.plustwenty.repository.PensionRepository;
import pe.plustwenty.repository.ProgramaRepository;
import pe.plustwenty.repository.UsuarioRepository;
import pe.plustwenty.service.data.CollectionRegistry;
import pe.plustwenty.service.data.DataAuthorization;
import pe.plustwenty.service.data.DataValidation;

/**
 * Fachada de la API generica utilizada por el frontend.
 *
 * <p>La clase coordina el flujo de lectura y escritura, mientras que las
 * responsabilidades especializadas se delegan en:</p>
 * <ul>
 *   <li>{@link CollectionRegistry}: colecciones, entidades y repositorios.</li>
 *   <li>{@link DataAuthorization}: permisos y campos editables por rol.</li>
 *   <li>{@link DataValidation}: reglas de validacion del dominio.</li>
 * </ul>
 */
@Service
@SuppressWarnings({"rawtypes", "unchecked"})
public class DataService {

    public static final List<String> COLECCIONES = CollectionRegistry.COLLECTIONS;

    private final ObjectMapper mapper;
    private final CounterService counters;
    private final PasswordEncoder encoder;
    private final NotificacionRepository notifications;
    private final ComprobantePagoRepository receipts;
    private final CollectionRegistry collections;
    private final DataAuthorization authorization;
    private final DataValidation validation;

    /**
     * Se conserva esta firma para mantener compatibilidad con los tests y la
     * configuracion existente del proyecto.
     */
    public DataService(ObjectMapper mapper, CounterService counters, PasswordEncoder encoder,
                       ProgramaRepository programas, CicloRepository ciclos,
                       EstudianteRepository estudiantes, UsuarioRepository usuarios,
                       MatriculaRepository matriculas, PensionRepository pensiones,
                       PagoRepository pagos, NotificacionRepository notificaciones,
                       AuditoriaRepository auditorias, ComprobantePagoRepository comprobantes) {
        this.mapper = mapper;
        this.counters = counters;
        this.encoder = encoder;
        this.notifications = notificaciones;
        this.receipts = comprobantes;
        this.collections = new CollectionRegistry(programas, ciclos, estudiantes, usuarios,
                matriculas, pensiones, pagos, notificaciones, auditorias);
        this.authorization = new DataAuthorization(mapper);
        this.validation = new DataValidation(estudiantes, usuarios, pensiones);
    }

    /** Datos que el usuario puede ver y el total de notificaciones sin leer. */
    @Transactional(readOnly = true)
    public Map<String, Object> bootstrap(Usuario currentUser) {
        Map<String, Object> response = new LinkedHashMap<>();
        Map<String, Object> data = new LinkedHashMap<>();
        if (currentUser != null) {
            for (String collection : COLECCIONES) {
                // Las notificaciones se consultan mediante endpoints paginados.
                if (!"notificaciones".equals(collection)) {
                    data.put(collection, collections.read(collection, currentUser));
                }
            }
        }
        response.put("me", currentUser);
        response.put("data", data);
        response.put("unreadCount", currentUser == null
                ? 0L : notifications.countByUserIdAndLeidaFalse(currentUser.id));
        return response;
    }

    @Transactional
    public Object insertar(String collection, JsonNode body, Usuario currentUser) {
        authorization.authorizeInsert(collection, currentUser);
        Object entity = convert(collection, body);
        validation.validateInsert(collection, entity, currentUser);
        return persist(collection, entity);
    }

    /** Carga de datos semilla: sin validaciones de negocio ni permisos. */
    @Transactional
    public Object importar(String collection, JsonNode item) {
        return persist(collection, convert(collection, item));
    }

    @Transactional
    public Object actualizar(String collection, String id, JsonNode changes, Usuario currentUser) {
        if (changes == null || !changes.isObject()) {
            throw new ApiException(400, "El cuerpo de la solicitud debe ser un objeto JSON.");
        }

        JpaRepository repository = collections.repository(collection);
        Optional<?> found = repository.findById(id);
        if (found.isEmpty()) {
            throw new ApiException(404, "Registro no encontrado.");
        }
        Object current = found.get();

        ObjectNode patch = changes.deepCopy();
        patch.remove("id");
        patch.remove("orden");
        authorization.restrictUpdate(collection, id, current, patch, currentUser);

        String newPassword = null;
        if ("users".equals(collection) && patch.hasNonNull("password")) {
            newPassword = patch.get("password").asText();
        }
        patch.remove("password");

        try {
            mapper.readerForUpdating(current).readValue(patch);
        } catch (IOException ex) {
            throw new ApiException(400, "Los datos enviados no son validos.");
        }

        validation.validateUpdated(current);
        if (current instanceof Usuario user && newPassword != null) {
            if (newPassword.isBlank()) {
                throw new ApiException(400, "La contrasena no puede estar vacia.");
            }
            user.password = encoder.encode(newPassword);
        }
        return repository.save(current);
    }

    private Object convert(String collection, JsonNode body) {
        if (body == null || !body.isObject()) {
            throw new ApiException(400, "El cuerpo de la solicitud debe ser un objeto JSON.");
        }
        ObjectNode node = body.deepCopy();
        if (!node.hasNonNull("id") || node.get("id").asText().isBlank()) {
            node.put("id", collection.substring(0, 3) + "_"
                    + UUID.randomUUID().toString().replace("-", "").substring(0, 12));
        }
        String id = node.get("id").asText();
        if (collections.repository(collection).existsById(id)) {
            throw new ApiException(409, "Ya existe un registro con el identificador " + id + ".");
        }
        try {
            return mapper.treeToValue(node, collections.entityType(collection));
        } catch (JsonProcessingException ex) {
            throw new ApiException(400, "Los datos enviados no son validos.");
        }
    }

    private Object persist(String collection, Object entity) {
        if (!(entity instanceof Ordenable orderable)) {
            throw new ApiException(500, "La entidad no admite ordenamiento.");
        }
        orderable.orden = counters.next("orden");
        if (entity instanceof Usuario user && user.password != null) {
            user.password = encoder.encode(user.password);
        }
        if (entity instanceof Pago payment) {
            persistReceipt(payment);
        }
        return collections.repository(collection).save(entity);
    }

    /** Separa el voucher en su propia tabla y deja en el pago solo la ruta. */
    private void persistReceipt(Pago payment) {
        String receipt = payment.comprobante;
        if (receipt != null && receipt.startsWith("data:")) {
            receipts.save(new ComprobantePago(payment.id, receipt));
            payment.comprobante = "/api/pagos/" + payment.id + "/comprobante";
        } else if (receipt != null && !receipt.startsWith("/api/pagos/")) {
            payment.comprobante = null;
        }
    }
}
