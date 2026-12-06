# Surco · tienda de música

Aplicación para una tienda física de música que publica un catálogo web y centraliza solicitudes de pedido del sitio, Instagram, Facebook y la tienda.

## Alcance de esta primera versión

- Catálogo público con vinilos, CD y accesorios.
- Formulario de solicitud sin pago en línea ni cuenta obligatoria.
- Panel interno para consultar y dar seguimiento a pedidos.
- Registro manual de pedidos recibidos por redes o presencialmente.
- Actualización de existencias, estados y notas de seguimiento.
- API Laravel protegida para las funciones del personal; el token queda en una cookie `HttpOnly` gestionada por Next.js.

Los productos de demostración y precios están en dólares estadounidenses. Los registros y datos son ficticios.

## Tecnologías

- Next.js, React y TypeScript: catálogo web y panel del personal.
- Laravel: validación, reglas de negocio y API.
- SQLite en desarrollo local; la propuesta de despliegue contempla PostgreSQL administrado.

## Iniciar en local

### API

1. Desde `backend`, copiar `.env.example` a `.env`.
2. Crear el archivo local de base de datos con `New-Item -ItemType File -Force database/database.sqlite`.
3. Definir `DEMO_STAFF_PASSWORD` con una contraseña local y conservar `APP_ENV=local`.
4. Ejecutar `composer install`, `php artisan key:generate` y `php artisan migrate --seed`.
5. Iniciar Laravel con `php artisan serve --host=127.0.0.1 --port=8000`.

El usuario local de ejemplo es `manager@surco.local`. Su contraseña solo se crea desde la variable local `DEMO_STAFF_PASSWORD`; no hay una contraseña de producción predeterminada.

### Sitio web

1. Desde `frontend`, copiar `.env.local.example` a `.env.local`.
2. Ejecutar `npm install` y `npm run dev`.
3. Abrir `http://localhost:3000`.

## Estructura de datos

La base guarda productos, clientes, pedidos, partidas de pedido, notas y cambios de estado. Cada solicitud conserva el canal de origen y el precio al momento de crearla. El inventario se descuenta al confirmar un pedido.

## Integración y despliegue

El flujo de GitHub Actions valida el frontend y prepara la base local de Laravel en cada pull request y actualización a `main`. Si luego se conectan los servicios de Render, se puede activar el despliegue agregando la variable `RENDER_DEPLOY_ENABLED=true` y los secretos `RENDER_FRONTEND_DEPLOY_HOOK` y `RENDER_API_DEPLOY_HOOK` al repositorio. En Render debe desactivarse el despliegue automático por push para que la publicación espere a que pasen las verificaciones.

Los servicios gratuitos son adecuados para la demostración del curso, con límites de disponibilidad y respaldo. El alojamiento gratuito no se presenta como garantía de operación continua para una tienda real.

## Próximos pasos

- Completar y revisar el panel de gestión del catálogo.
- Añadir verificaciones automatizadas en GitHub Actions y conectar despliegues.
- Documentar seguridad, límites del alojamiento gratuito y ruta de crecimiento para la propuesta del curso.
