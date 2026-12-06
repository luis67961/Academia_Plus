-- Ejecutar UNA vez en Supabase (SQL Editor) DESPUÉS del primer arranque de la app,
-- cuando Hibernate (ddl-auto=update) ya creó las tablas.
--
-- Por qué: Supabase publica el esquema "public" por su API REST (PostgREST) con la clave anon.
-- Una tabla sin RLS queda legible/escribible con esa clave pública (incluye usuario.password_hash).
-- La app NO usa esa API: se conecta por JDBC con el rol "postgres", que ignora RLS,
-- así que activar RLS sin políticas no afecta a la app y cierra el acceso externo.

DO $$
DECLARE t text;
BEGIN
  FOR t IN
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename IN ('auditoria','ciclo','comprobante_pago','contador','estudiante',
                        'matricula','notificacion','pago','pension','programa','usuario')
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;

-- Verificación: todas deben salir con rowsecurity = true
SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public' ORDER BY 1;
