-- Restricciones de integridad para evitar dobles reservas a nivel de base de datos.
-- La lógica de aplicación también valida con locks asesorativos de PostgreSQL.

CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "appointments"
  ADD CONSTRAINT "appointments_no_dentist_overlap"
  EXCLUDE USING gist (
    "dentistId" WITH =,
    tsrange("startsAt", "endsAt", '[)') WITH &&
  )
  WHERE ("status" <> 'CANCELADA');

ALTER TABLE "appointments"
  ADD CONSTRAINT "appointments_no_office_overlap"
  EXCLUDE USING gist (
    "officeId" WITH =,
    tsrange("startsAt", "endsAt", '[)') WITH &&
  )
  WHERE ("status" <> 'CANCELADA');

ALTER TABLE "appointments"
  ADD CONSTRAINT "appointments_valid_range"
  CHECK ("endsAt" > "startsAt");
