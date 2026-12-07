package pe.plustwenty.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.io.InputStream;
import java.util.Iterator;
import java.util.Map;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Carga inicial de los datos de demostracion desde seed/seed.json. */
@Service
public class SeedService {

    private final ObjectMapper mapper;
    private final DataService data;
    private final CounterService counters;

    public SeedService(ObjectMapper mapper, DataService data, CounterService counters) {
        this.mapper = mapper;
        this.data = data;
        this.counters = counters;
    }

    @Transactional
    public void cargar() {
        JsonNode root;
        try (InputStream input = new ClassPathResource("seed/seed.json").getInputStream()) {
            root = mapper.readTree(input);
        } catch (IOException ex) {
            throw new IllegalStateException("No se pudo leer seed/seed.json", ex);
        }

        for (String collection : DataService.COLECCIONES) {
            for (JsonNode item : root.path(collection)) {
                data.importar(collection, item);
            }
        }
        Iterator<Map.Entry<String, JsonNode>> iterator = root.path("counters").fields();
        while (iterator.hasNext()) {
            Map.Entry<String, JsonNode> entry = iterator.next();
            counters.set(entry.getKey(), entry.getValue().asLong());
        }
    }
}
