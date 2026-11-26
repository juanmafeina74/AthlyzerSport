CREATE TABLE "wellness_registro" (
    "id" SERIAL NOT NULL,
    "id_jugador" INTEGER NOT NULL,
    "id_equipo" INTEGER NOT NULL,
    "fecha_respuesta" TIMESTAMPTZ(3) NOT NULL,
    "fecha_registro" DATE NOT NULL,
    "zona_horaria" VARCHAR(100) NOT NULL,
    "version_cuestionario" INTEGER NOT NULL DEFAULT 1,
    "origen" VARCHAR(30) NOT NULL,
    "clave_origen" VARCHAR(64) NOT NULL,
    "registrado_por" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "calidad_sueno" INTEGER NOT NULL,
    "estres" INTEGER NOT NULL,
    "fatiga" INTEGER NOT NULL,
    "dolor_muscular" INTEGER NOT NULL,
    "estado_animo" INTEGER NOT NULL,
    "tiene_sintomas" BOOLEAN NOT NULL,
    "detalle_sintomas" VARCHAR(2000),
    CONSTRAINT "wellness_registro_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "esfuerzo_registro" (
    "id" SERIAL NOT NULL,
    "id_jugador" INTEGER NOT NULL,
    "id_equipo" INTEGER NOT NULL,
    "fecha_respuesta" TIMESTAMPTZ(3) NOT NULL,
    "fecha_registro" DATE NOT NULL,
    "zona_horaria" VARCHAR(100) NOT NULL,
    "version_cuestionario" INTEGER NOT NULL DEFAULT 1,
    "origen" VARCHAR(30) NOT NULL,
    "clave_origen" VARCHAR(64) NOT NULL,
    "registrado_por" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "rpe_fisico" DECIMAL(8,3) NOT NULL,
    "rpe_tecnico_tactico" DECIMAL(8,3) NOT NULL,
    CONSTRAINT "esfuerzo_registro_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "wellness_registro_clave_origen_key" ON "wellness_registro"("clave_origen");
CREATE INDEX "wellness_registro_id_jugador_fecha_registro_idx" ON "wellness_registro"("id_jugador", "fecha_registro");
CREATE INDEX "wellness_registro_id_equipo_fecha_registro_idx" ON "wellness_registro"("id_equipo", "fecha_registro");
CREATE UNIQUE INDEX "esfuerzo_registro_clave_origen_key" ON "esfuerzo_registro"("clave_origen");
CREATE INDEX "esfuerzo_registro_id_jugador_fecha_registro_idx" ON "esfuerzo_registro"("id_jugador", "fecha_registro");
CREATE INDEX "esfuerzo_registro_id_equipo_fecha_registro_idx" ON "esfuerzo_registro"("id_equipo", "fecha_registro");

ALTER TABLE "wellness_registro" ADD CONSTRAINT "wellness_registro_id_jugador_fkey" FOREIGN KEY ("id_jugador") REFERENCES "jugador"("id_jugador") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "wellness_registro" ADD CONSTRAINT "wellness_registro_id_equipo_fkey" FOREIGN KEY ("id_equipo") REFERENCES "equipo"("id_equipo") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "wellness_registro" ADD CONSTRAINT "wellness_registro_registrado_por_fkey" FOREIGN KEY ("registrado_por") REFERENCES "usuario"("id_usuario") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "esfuerzo_registro" ADD CONSTRAINT "esfuerzo_registro_id_jugador_fkey" FOREIGN KEY ("id_jugador") REFERENCES "jugador"("id_jugador") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "esfuerzo_registro" ADD CONSTRAINT "esfuerzo_registro_id_equipo_fkey" FOREIGN KEY ("id_equipo") REFERENCES "equipo"("id_equipo") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "esfuerzo_registro" ADD CONSTRAINT "esfuerzo_registro_registrado_por_fkey" FOREIGN KEY ("registrado_por") REFERENCES "usuario"("id_usuario") ON DELETE RESTRICT ON UPDATE CASCADE;