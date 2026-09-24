# DeliCakes

Gestión de pedidos, inventario y cierre diario para una sola sucursal.

## Stack

- Next.js 16 (App Router + Server Actions)
- TypeScript
- Tailwind CSS (estética shadcn/ui)
- Prisma ORM + PostgreSQL
- Autenticación por cookie con roles `ADMIN` / `EMPLEADO` y protección en `middleware.ts`

## Configuración

1. **Crear la base de datos**: ejecuta el bloque SQL completo de [`prisma/init.sql`](prisma/init.sql) en tu PostgreSQL (psql, pgAdmin, DBeaver...). Crea las tablas, enums y siembra el usuario admin + productos de ejemplo.

2. **Configurar la variable de entorno**: copia `.env.example` como `.env` y pon tu cadena de conexión:

   ```env
   DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/delicakes?schema=public"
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

- `/login` → redirige según rol: `ADMIN` a `/dashboard/admin`, `EMPLEADO` a `/dashboard/empleado`.
- `/dashboard/empleado` → POS (nuevo pedido con carrito), pedidos del día con cambio de estado, stock solo lectura.
- `/dashboard/admin` → CRUD de inventario, ajustes manuales de stock, cierre diario (recaudado, costos, balance, desglose por método de pago), historial de pedidos con cancelación (restaura stock) y gestión de usuarios.

Si un empleado intenta entrar a `/dashboard/admin`, el middleware lo redirige con `?error=access-denied`.

## Reglas de negocio

- **Transacción atómica**: crear un pedido valida y descuenta stock dentro de `prisma.$transaction` (update condicional anti race-condition). Los precios se toman de la BD, nunca del cliente.
- **Cancelar pedido** (solo admin): devuelve el stock en transacción y marca `CANCELADO`.
- **Cierre diario**: excluye cancelados del recaudado; balance = recaudado − costo (COGS).
