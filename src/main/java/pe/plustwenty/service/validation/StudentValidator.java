package pe.plustwenty.service.validation;

import java.time.LocalDate;
import java.time.Period;
import java.util.Locale;
import java.util.regex.Pattern;
import pe.plustwenty.model.Apoderado;
import pe.plustwenty.model.Estudiante;
import pe.plustwenty.service.ApiException;

/** Reglas unicas para validar y normalizar la ficha de un estudiante. */
public final class StudentValidator {

    private static final Pattern DNI = Pattern.compile("^\\d{8}$");
    private static final Pattern PHONE = Pattern.compile("^9\\d{8}$");
    private static final Pattern EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$");

    private StudentValidator() {
    }

    public static void validate(Estudiante student) {
        if (student == null) {
            throw new ApiException(400, "Faltan los datos del estudiante.");
        }
        student.dni = trim(student.dni);
        student.telefono = trimOrNull(student.telefono);
        student.email = emailOrNull(student.email);

        if (student.dni == null || !DNI.matcher(student.dni).matches()) {
            throw new ApiException(400, "El DNI debe tener exactamente 8 digitos.");
        }
        if (student.telefono != null && !PHONE.matcher(student.telefono).matches()) {
            throw new ApiException(400, "El telefono debe tener 9 digitos y empezar con 9.");
        }
        if (student.email != null && !EMAIL.matcher(student.email).matches()) {
            throw new ApiException(400, "Indica un correo electronico valido.");
        }
        validateBirthDate(student.fechaNacimiento);
        validateGuardian(student.apoderado);
    }

    private static void validateGuardian(Apoderado guardian) {
        if (guardian == null) {
            return;
        }
        guardian.telefono = trimOrNull(guardian.telefono);
        guardian.dni = trimOrNull(guardian.dni);
        if (guardian.telefono != null && !PHONE.matcher(guardian.telefono).matches()) {
            throw new ApiException(400,
                    "El telefono del apoderado debe tener 9 digitos y empezar con 9.");
        }
        if (guardian.dni != null && !DNI.matcher(guardian.dni).matches()) {
            throw new ApiException(400, "El DNI del apoderado debe tener exactamente 8 digitos.");
        }
    }

    private static void validateBirthDate(String value) {
        if (value == null || value.isBlank()) {
            return;
        }
        LocalDate birthDate;
        try {
            birthDate = LocalDate.parse(value.trim());
        } catch (RuntimeException ex) {
            throw new ApiException(400, "La fecha de nacimiento no es valida.");
        }
        LocalDate today = LocalDate.now();
        if (!birthDate.isBefore(today)) {
            throw new ApiException(400,
                    "La fecha de nacimiento no puede ser hoy ni una fecha futura.");
        }
        int age = Period.between(birthDate, today).getYears();
        if (age < 10 || age > 100) {
            throw new ApiException(400, "La edad del estudiante debe estar entre 10 y 100 anos.");
        }
    }

    private static String emailOrNull(String value) {
        String result = trimOrNull(value);
        return result == null ? null : result.toLowerCase(Locale.ROOT);
    }

    private static String trimOrNull(String value) {
        String result = trim(value);
        return result == null || result.isEmpty() ? null : result;
    }

    private static String trim(String value) {
        return value == null ? null : value.trim();
    }
}
