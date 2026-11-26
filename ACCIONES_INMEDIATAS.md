# Acciones Inmediatas - AthLyzer Sports Train
**Fecha:** 2026-11-24  
**Prioridad:** CRÍTICA Y ALTA

---

## ⚡ ACCIONES CRÍTICAS (Hoy/Mañana)

### 1️⃣ Vulnerabilidades de Seguridad - npm audit

#### Paso 1: Revisar y fijar vulnerabilidades del backend

```powershell
# En Windows PowerShell
cd "C:\Users\jmmiguel\OneDrive - Sopra Steria\Documents\Workspace2026\AthlyzerSport\backend"

# Ver detalle de vulnerabilidades
npm audit

# Opción A: Fix básico (recomendado primero)
npm audit fix

# Validar que sigue funcionando
npm run lint
npm run build
npm test
```

**⚠️ Notas:**
- Presta atención a cambios en `package-lock.json`
- Si falla algún test, es posible que `@nestjs/mau` sea incompatible
- En ese caso, considera si `@nestjs/mau` es necesaria (es para scaffolding)

#### Paso 2: Fijar vulnerabilidades del frontend

```powershell
cd ..\frontend

npm audit
npm audit fix
npm run build  # Validar
```

#### Paso 3: Commit de cambios

```bash
git add backend/package-lock.json frontend/package-lock.json
git commit -m "fix: resolve npm audit vulnerabilities

- Backend: 23 vulnerabilities fixed
- Frontend: 3 vulnerabilities fixed
- All tests passing and builds successful"

git push origin main
```

---

### 2️⃣ Externalizar VITE_API_URL

#### Paso 1: Crear `.env.example` en frontend

```bash
cat > frontend/.env.example << 'EOF'
# API Backend URL
VITE_API_URL=http://localhost:3000/api

# Producción (ejemplo)
# VITE_API_URL=https://api.athlyzer.com/api
EOF
```

#### Paso 2: Crear `.env.local` para desarrollo (NO versionar)

```bash
# frontend/.env.local
VITE_API_URL=http://localhost:3000/api
```

Añadir a `.gitignore`:
```
frontend/.env.local
frontend/.env.production.local
```

#### Paso 3: Actualizar services para usar variable

**Buscar todas las referencias a `http://localhost:3000/api`:**

```powershell
cd frontend
grep -r "localhost:3000" src/
```

Reemplazar en cada archivo:

```typescript
// Antes:
const API_URL = "http://localhost:3000/api";

// Después:
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
```

#### Paso 4: Validar que funciona

```bash
# Desarrollo
npm run dev  # Debe funcionar con localhost:3000

# Build
npm run build  # Debe completar sin errores
```

#### Paso 5: Commit

```bash
git add frontend/.env.example frontend/.gitignore src/
git commit -m "feat: externalize VITE_API_URL configuration

- Add .env.example template
- Read VITE_API_URL from environment
- Fallback to localhost:3000/api for development
- Enables easy deployment to different environments"

git push origin main
```

---

### 3️⃣ Instalar y Configurar Helmet (Seguridad HTTP)

#### Paso 1: Instalar @nestjs/helmet

```powershell
cd backend
npm install @nestjs/helmet
npm run build  # Validar
```

#### Paso 2: Configurar en main.ts

**Archivo:** `backend/src/main.ts`

Busca la línea donde se crea el app:

```typescript
// Importar
import helmet from '@nestjs/helmet';

// En la función bootstrap(), después de crear el app:
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  
  // Añadir Helmet ANTES del CORS
  app.use(helmet());
  
  // Después: CORS config existente
  app.enableCors({
    // ... tu config actual
  });
  
  // ... resto del código
}
```

#### Paso 3: Configurar CSP headers (Content Security Policy)

**Archivo:** `backend/src/main.ts`

```typescript
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],  // Tailwind necesita esto
        scriptSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "https:"],
        connectSrc: ["'self'", "http://localhost:5173"],  // Frontend dev
        fontSrc: ["'self'"],
        frameSrc: ["'none'"],
        objectSrc: ["'none'"],
      },
    },
    hsts: { maxAge: 31536000, includeSubDomains: true },
    noSniff: true,
    xssFilter: true,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  })
);
```

#### Paso 4: Validar

```bash
npm run build
npm run test
npm run start:dev

# En otro terminal, validar headers:
curl -i http://localhost:3000/api
# Buscar: Strict-Transport-Security, X-Frame-Options, etc.
```

#### Paso 5: Commit

```bash
git add backend/package-lock.json backend/src/main.ts
git commit -m "feat: add helmet and CSP security headers

- Install @nestjs/helmet
- Configure Content-Security-Policy
- Add HSTS, noSniff, XSS Filter
- Protects against clickjacking and injection attacks"

git push origin main
```

---

## 🎯 ACCIONES ALTAS (Esta semana)

### 4️⃣ CRUD Completo de Lesiones

#### Paso 1: Backend - Implementar PATCH /api/lesiones/:id

**Archivo:** `backend/src/lesiones/lesiones.controller.ts`

```typescript
// Importar
import { UpdateLesionDto } from './dto/update-lesion.dto';

// Añadir método
@Patch(':id')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'usuario')
async update(@Param('id', ParseIntPipe) id: number, @Body() updateLesionDto: UpdateLesionDto) {
  return this.lesionesService.update(id, updateLesionDto);
}
```

#### Paso 2: Backend - Crear UpdateLesionDto

**Archivo:** `backend/src/lesiones/dto/update-lesion.dto.ts`

```typescript
import { PartialType } from '@nestjs/mapped-types';
import { CreateLesionDto } from './create-lesion.dto';

export class UpdateLesionDto extends PartialType(CreateLesionDto) {}
```

#### Paso 3: Backend - Implementar método update en service

**Archivo:** `backend/src/lesiones/lesiones.service.ts`

```typescript
async update(id: number, updateLesionDto: UpdateLesionDto) {
  // Validar que la lesión existe
  const lesion = await this.prisma.lesion.findUnique({ where: { id } });
  if (!lesion) throw new NotFoundException(`Lesión ${id} no encontrada`);

  // Si se cambia de fase, validar reglas
  if (updateLesionDto.fase) {
    const fasesValidas = ['Fase 1', 'Fase 2', 'Fase 3', 'Fase 4', 'Alta Médica'];
    if (!fasesValidas.includes(updateLesionDto.fase)) {
      throw new BadRequestException('Fase inválida');
    }

    // Alta Médica solo desde Fase 4
    if (updateLesionDto.fase === 'Alta Médica' && lesion.fase !== 'Fase 4') {
      throw new BadRequestException('Alta Médica solo desde Fase 4');
    }

    // No permitir cambios tras Alta Médica
    if (lesion.fase === 'Alta Médica') {
      throw new BadRequestException('No se puede modificar lesión dada de alta');
    }
  }

  return this.prisma.lesion.update({
    where: { id },
    data: updateLesionDto,
    include: {
      jugador: { select: { id: true, nombre: true } },
    },
  });
}
```

#### Paso 4: Implementar DELETE /api/lesiones/:id

```typescript
// En controller
@Delete(':id')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
async remove(@Param('id', ParseIntPipe) id: number) {
  return this.lesionesService.remove(id);
}

// En service
async remove(id: number) {
  const lesion = await this.prisma.lesion.findUnique({ where: { id } });
  if (!lesion) throw new NotFoundException(`Lesión ${id} no encontrada`);

  if (lesion.fase === 'Alta Médica') {
    throw new BadRequestException('No se pueden eliminar lesiones dadas de alta');
  }

  return this.prisma.lesion.delete({
    where: { id },
  });
}
```

#### Paso 5: Escribir tests

**Archivo:** `backend/src/lesiones/lesiones.service.spec.ts`

```typescript
describe('Lesiones Service - CRUD Completo', () => {
  it('debe actualizar fase de lesión', async () => {
    // Test implementation
  });

  it('no debe permitir Alta Médica fuera de Fase 4', async () => {
    // Test implementation
  });

  it('no debe permitir cambios tras Alta Médica', async () => {
    // Test implementation
  });

  it('debe eliminar lesión solo si no está de alta', async () => {
    // Test implementation
  });
});
```

#### Paso 6: Commit

```bash
git add backend/src/lesiones/
git commit -m "feat: implement full CRUD for lesiones

- Add PATCH /api/lesiones/:id for updates
- Add DELETE /api/lesiones/:id (admin only)
- Validate phase transition rules
- Prevent changes after Alta Médica
- Add comprehensive tests"

git push origin main
```

---

### 5️⃣ Filtrar Lesiones por Equipo (Backend)

#### Paso 1: Actualizar GET /api/lesiones

**Archivo:** `backend/src/lesiones/lesiones.controller.ts`

```typescript
@Get()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'usuario')
async findAll(
  @Query('id_equipo', new ParseIntPipe({ optional: true })) idEquipo?: number,
  @Query('id_jugador', new ParseIntPipe({ optional: true })) idJugador?: number,
  @Query('skip', new ParseIntPipe({ optional: true })) skip = 0,
  @Query('take', new ParseIntPipe({ optional: true })) take = 50,
) {
  return this.lesionesService.findAll({ idEquipo, idJugador, skip, take });
}
```

#### Paso 2: Actualizar servicio

**Archivo:** `backend/src/lesiones/lesiones.service.ts`

```typescript
async findAll(filters: {
  idEquipo?: number;
  idJugador?: number;
  skip?: number;
  take?: number;
}) {
  const where = {};
  
  if (filters.idJugador) {
    where.id_jugador = filters.idJugador;
  }

  if (filters.idEquipo) {
    // Lesiones de jugadores pertenecientes a ese equipo
    where.jugador = {
      jugador_equipo: {
        some: {
          id_equipo: filters.idEquipo,
        },
      },
    };
  }

  return this.prisma.lesion.findMany({
    where,
    include: {
      jugador: {
        include: {
          jugador_equipo: { where: { activo: true } },
        },
      },
    },
    skip: filters.skip || 0,
    take: filters.take || 50,
    orderBy: { fecha_inicio: 'desc' },
  });
}
```

#### Paso 3: Tests

```typescript
it('debe filtrar lesiones por equipo', async () => {
  // Test implementation
});

it('debe filtrar lesiones por jugador', async () => {
  // Test implementation
});
```

---

## 📋 Checklist de Verificación

Antes de considerar completada esta fase:

- [ ] `npm audit` sin vulnerabilidades CRÍTICAS/ALTAS en prod
- [ ] `npm run build` y `npm run test` pasando en backend
- [ ] `npm run build` pasando en frontend
- [ ] VITE_API_URL funciona en desarrollo y build
- [ ] Helmet headers validados con `curl`
- [ ] Lesiones: PATCH y DELETE operativos
- [ ] Lesiones: Filtro por equipo funciona
- [ ] Nuevos tests escritos y pasando
- [ ] Commits realizados y pusheados a main
- [ ] `.env.example` y `README.md` actualizados

---

## 🔧 Comandos Útiles

```bash
# Validar que el backend funciona
cd backend && npm run start:dev

# Validar tests
npm run test

# Validar build
npm run build

# Validar lint
npm run lint

# Ver commits realizados
git log --oneline -5

# Revertir cambios si algo falla
git reset --hard HEAD~1
```

---

## 📞 Contacto / Dudas

Si encuentras problemas:
1. Lee el error completo
2. Revisa que estés en el directorio correcto
3. Verifica que las rutas de archivos son correctas para Windows
4. Si falla un test, ejecuta en modo debug: `npm run test:debug`

**Próximo checkpoint:** Cuando todas las acciones críticas estén completadas (estimado: 2-3 días)
