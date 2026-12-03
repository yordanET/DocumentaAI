# DocumentaAI

Aplicación con frontend Astro/React/Tailwind, API Express y MySQL externo. Los documentos se almacenan mediante el driver configurado en el backend (Cloudinary en el despliegue recomendado); Gemini se invoca exclusivamente desde el backend.

## Arquitectura de producción

```text
Navegador -- HTTP :3002 --> frontend (Nginx, estáticos + /api proxy)
                                  |
                                  +--> backend:3000 (red Docker privada)
                                            |
                                            +--> MySQL externo
                                            +--> Cloudinary / Gemini / SMTP
```

Compose contiene solo `frontend` y `backend`. MySQL no se ejecuta en Docker y no hay un puerto publicado para Express; el único puerto público del Compose es `3002`.

## Requisitos

- Docker Engine y Docker Compose V2 en el VPS.
- Puerto TCP `3002` permitido en el firewall de Hostinger si se accederá directamente por ese puerto.
- Un servidor MySQL accesible desde el VPS, con el esquema de la aplicación ya creado y un usuario con permisos limitados a esa base.
- Credenciales válidas para los servicios que se usen (JWT, Cloudinary, Gemini y SMTP), configuradas únicamente en `backend/.env`.
- Para desarrollo local: Node.js `20.16+` de la rama 20 para backend y Node.js 24 para frontend, más MySQL accesible.

## Variables de entorno

### Compose y Astro

El `.env` de la raíz controla puerto, base de datos, orígenes permitidos y valores públicos de compilación. Parte de `.env.example` y sustituye los valores locales por los de tu entorno. No pongas secretos en este archivo: `PUBLIC_*` termina incluido en el JavaScript del navegador.

| Variable | Uso | Valor de ejemplo |
|---|---|---|
| `FRONTEND_PORT` | Puerto publicado en el servidor | `3002` |
| `DB_HOST` | Host MySQL visto desde el contenedor | `host.docker.internal` |
| `DB_PORT` | Puerto MySQL | `3306` |
| `CORS_ORIGIN` | Orígenes web permitidos, separados por coma | `http://localhost:3002` |
| `FRONTEND_URL` | URL base usada por correos/enlaces | `http://localhost:3002` |
| `PUBLIC_API_URL` | API compilada en el cliente web | `/api` |
| `PUBLIC_SITE_URL` | URL pública del sitio | `http://localhost:3002` |

El frontend local conserva su `frontend/.env` y puede llamar al backend de desarrollo en `http://localhost:3000/api`. En Docker, `PUBLIC_API_URL=/api` hace que el navegador use el mismo origen y Nginx reenvíe las llamadas a Express.

### Backend

Compose carga las variables sensibles desde `backend/.env`. Se conserva ese archivo y no se copia dentro de la imagen. Si falta, crea uno desde `backend/.env.example` sin reemplazar un archivo existente. Configura allí `JWT_SECRET`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `STORAGE_DRIVER` y las credenciales aplicables de Cloudinary, Gemini, Netlify Blobs y SMTP. En producción `DEV_EMAIL_LOG` debe ser `false`.

Compose establece `NODE_ENV=production`, `PORT=3000`, `DB_HOST`, `DB_PORT`, `CORS_ORIGIN` y `FRONTEND_URL`. Las otras variables continúan viniendo de `backend/.env`.

## Desarrollo local

Usa dos terminales, una por aplicación:

```powershell
cd backend
npm ci
npm run dev
```

En otra terminal:

```powershell
cd frontend
npm ci
npm run dev
```

El backend necesita MySQL disponible y la configuración correspondiente en `backend/.env`. Astro inicia en el puerto `3002`; el frontend de desarrollo usa `PUBLIC_API_URL` de `frontend/.env`, normalmente `http://localhost:3000/api`. Comprobación del backend: `http://localhost:3000/health`.

## Despliegue en Hostinger VPS

1. Instala Docker Engine y el plugin Docker Compose V2; clona el repositorio en el VPS.
2. Crea `backend/.env` desde `backend/.env.example` únicamente si aún no existe. Completa credenciales reales en el VPS; no las añadas a Git ni a los Dockerfiles.
3. Configura el `.env` de la raíz (puedes usar `.env.example` como plantilla):
   - MySQL instalado en el mismo VPS: `DB_HOST=host.docker.internal`. Compose agrega `host.docker.internal:host-gateway`.
   - MySQL en otro servidor: establece `DB_HOST` a su IP privada o nombre DNS y `DB_PORT` al puerto configurado.
   - Cambia `CORS_ORIGIN`, `FRONTEND_URL` y `PUBLIC_SITE_URL` por el origen/dominio real, por ejemplo `https://documenta.ejemplo.com`. Mantén `PUBLIC_API_URL=/api`.
   - Conserva `FRONTEND_PORT=3002` si ese es el puerto asignado.
4. Verifica la conexión MySQL desde la red de Docker antes de iniciar. El usuario MySQL debe permitir conexiones desde la IP/red privada Docker del VPS. Para una base en el mismo VPS, ajusta `bind-address` y los permisos de usuario para aceptar solo la interfaz/subred Docker necesaria. No abras `3306` a Internet ni publiques ese puerto desde Compose.
5. Valida y construye/inicia:

```bash
docker compose config --quiet
docker compose up -d --build
docker compose ps
docker compose logs --tail=100
```

Abre `http://IP_DEL_VPS:3002`. El healthcheck del backend requiere que Express inicie y valide conexión a MySQL; el frontend espera a que el backend esté saludable. Comprueba la respuesta integrada en `http://IP_DEL_VPS:3002/health`: Nginx la reenvía al backend sin publicar el puerto 3000.

### Ciclo de actualización

```bash
git pull
docker compose up -d --build
docker compose ps
docker compose logs -f
```

Para detener los contenedores: `docker compose down`. Esto no elimina la base MySQL externa. Para reiniciar: `docker compose restart`. No ejecutes comandos que borren volúmenes o datos de MySQL.

## Dominio y HTTPS

Para una prueba se puede usar directamente `IP:3002`. Para producción, apunta un dominio al VPS y configura HTTPS con un proxy inverso del host (por ejemplo, Nginx/Caddy ya administrado en el servidor) que reenvíe el tráfico TLS al puerto `3002`. En ese caso limita el acceso público a `3002` a ese proxy o a la red local, si tu arquitectura lo permite. Actualiza `CORS_ORIGIN`, `FRONTEND_URL` y `PUBLIC_SITE_URL` con el dominio HTTPS y vuelve a construir el frontend. El Compose incluido no añade un terminador TLS ni servicios adicionales.

## Validación y límites

El backend expone `/health` internamente y realiza `SELECT 1` a MySQL durante el arranque. La API usa JWT Bearer; el cliente guarda la sesión en el navegador, no se depende de cookies cross-site. En producción Express confía en un proxy inmediato para leer correctamente IP/protocolo reenviados por Nginx.

Ejecuta comprobaciones locales:

```bash
cd backend && npm test && npm run check
cd ../frontend && npm run check:static && npm run build
```

La construcción de Compose necesita Docker disponible y credenciales/servicios válidos para arrancar la aplicación. La persistencia de documentos depende del driver configurado: se recomienda Cloudinary para producción; el almacenamiento local del contenedor no se comparte ni se respalda al recrear contenedores.
