# DeliCakes

Gestión de pedidos, inventario y cierre diario para una sola sucursal.

## Stack

- Next.js 16 (App Router + Server Actions)
- TypeScript
- Tailwind CSS (estética shadcn/ui)
- Prisma ORM + PostgreSQL
- Autenticación por cookie firmada (HMAC) con roles `ADMIN` / `EMPLOYEE`, expiración de 12 horas y protección en `middleware.ts`

## Configuración

1. **Crear la base de datos**: ejecuta el bloque SQL completo de [`prisma/init.sql`](prisma/init.sql) en tu PostgreSQL (psql, pgAdmin, DBeaver...). Crea las tablas, enums y siembra el usuario admin + productos de ejemplo.

   Si ya tienes una base de datos de una versión anterior, ejecuta también [`prisma/update-arqueo-caja.sql`](prisma/update-arqueo-caja.sql) para agregar los campos del arqueo de caja y el tipo de movimiento de los pagos.

2. **Configurar las variables de entorno**: copia `.env.example` como `.env` y completa la conexión y el secreto de sesión:

   ```env
   DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/delicakes?schema=public"
   AUTH_SECRET="una-cadena-larga-y-aleatoria"
   ```

   Genera `AUTH_SECRET` con:

   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

3. **Generar el cliente de Prisma** (si aún no se hizo):

   ```bash
   npx prisma generate
   ```

4. **Arrancar**:

   ```bash
   npm run dev
   ```

## Acceso

| Rol | Credenciales |
| --- | --- |
| Admin | `admin@admin123.com` / `admin` |
| Empleado | Se crea desde el panel de administración (pestaña Usuarios) |

## Rutas por rol

- `/login` → redirige según rol: `ADMIN` a `/dashboard/admin`, `EMPLOYEE` a `/dashboard/empleado`.
- `/dashboard/empleado` → cierre diario con inventario, movimientos de dinero y arqueo de caja; registro de encargos y catálogo en solo lectura.
- `/dashboard/admin` → CRUD de inventario, revisión/aprobación/eliminación de cierres, gestión de encargos y usuarios.

Si un empleado intenta entrar a `/dashboard/admin`, el middleware lo redirige con `?error=access-denied`.

## Reglas de negocio

- **Inventario del día**: `vendidos = inicial + producción - merma - final`. La venta teórica se calcula con el precio de cada producto.
- **Arqueo de caja**: el empleado declara ventas de mostrador por método (efectivo, tarjeta, transferencia) y captura el conteo físico.
  - `efectivo esperado = fondo inicial + ventas en efectivo + anticipos/abonos en efectivo - gastos - retiros`.
  - Los anticipos y abonos se toman automáticamente de los pagos de encargos registrados en la fecha.
  - La diferencia se marca como cuadrado, sobrante o faltante. Un faltante no bloquea el cierre: queda registrado para revisión del administrador.
- **Pagos de encargos**: cada pago se guarda con método (`CASH`, `CARD`, `TRANSFER`) y tipo (`DEPOSIT`, `PARTIAL_PAYMENT`, `FINAL_PAYMENT`) para afectar el cierre de su fecha.
- **Eliminar cierre** (solo admin): restaura el stock y desvincula los pagos del cierre, solo si no existe un cierre posterior y el stock no cambió después.
- **Operaciones atómicas**: los cierres y pagos se guardan dentro de `prisma.$transaction` para evitar inconsistencias.
