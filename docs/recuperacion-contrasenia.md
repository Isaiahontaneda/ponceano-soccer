# Recuperación de contraseña

## Cómo funciona

```
/login ──"¿Olvidaste tu contraseña?"──► /recuperar
   El usuario escribe su correo
   POST /api/auth/recuperar  ──►  Supabase envía un correo con un enlace
   El usuario abre el enlace del correo
   GET /auth/confirmar?token_hash=...&type=recovery
        └─ verifyOtp: crea una sesión temporal de recuperación ──► /nueva-contrasenia
   El usuario escribe su nueva contraseña (dos veces)
   POST /api/auth/nueva-contrasenia  ──►  updateUser({ password }) ──► cierra la sesión
   ──► /login?mensaje=contrasenia-actualizada
```

| Pieza | Archivo |
| --- | --- |
| Pedir el enlace | `backend/controladores/auth/recuperar.js` |
| Abrir el enlace | `backend/controladores/auth/confirmar.js` (ruta `app/auth/confirmar/route.js`) |
| Guardar la contraseña | `backend/controladores/auth/nuevaContrasenia.js` |
| URL del sitio | `backend/sitio.js` (`sitioUrl()`, lee `SITIO_URL`) |
| Validación | `backend/validaciones/recuperacion.js` y `validarCorreo` / `validarContrasenia` de `usuario.js` |
| Pantallas | `frontend/paginas/Recuperar.js`, `NuevaContrasenia.js` y los avisos de `Login.js` |

## Lo que hay que configurar

### 0. Variable `SITIO_URL`

- En `.env.local`: `SITIO_URL=http://localhost:3000`
- En Vercel (Settings → Environment Variables): `SITIO_URL=https://<dominio-produccion>`, sin `/` al final.

Sin esta variable, `POST /api/auth/recuperar` responde 500 y el registro del servidor dice que falta `SITIO_URL`.

### 1. Authentication → URL Configuration

- **Site URL:** el dominio de producción (`https://<dominio-produccion>`).
- **Redirect URLs:** agrega las dos:
  - `http://localhost:3000/auth/confirmar`
  - `https://<dominio-produccion>/auth/confirmar`

Supabase solo acepta un `redirectTo` que esté en esta lista. Si no está, usa la Site URL y el enlace no llega a
`/auth/confirmar`.

### 2. Authentication → Email Templates → Reset Password

Cambia el enlace del correo por:

```html
<a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=recovery">Restablecer contraseña</a>
```

Con `{{ .RedirectTo }}`, el mismo enlace sirve en local y en producción, porque toma el `redirectTo` que envía el
servidor (`SITIO_URL` + `/auth/confirmar`). La plantilla que trae Supabase por defecto (`{{ .ConfirmationURL }}`) no
funciona con este flujo: pasa por el servidor de Supabase y vuelve sin `token_hash`.

### 3. Limitación del correo de Supabase

Sin un SMTP propio, Supabase **solo envía correos a los miembros del equipo** de la organización, y con un límite muy
bajo por hora. Para la demostración sirve el correo del dueño del proyecto.

Para usuarios reales hace falta configurar un SMTP propio (Resend, Brevo u otro) en **Authentication → SMTP Settings**.

Los usuarios de demostración (`@ponceano.test`) nunca reciben correos: el dominio `.test` está reservado.

### 4. Recomendado: Authentication → Sign In / Providers → Email → "Secure password change"

`POST /api/auth/nueva-contrasenia` acepta cualquier sesión válida, no solo la de recuperación. Con esta opción,
Supabase pide volver a autenticarse si la sesión tiene más de 24 horas, así una sesión vieja robada no basta para
cambiar la contraseña. La sesión de recuperación es nueva, así que el flujo no cambia.

## Cómo probarlo

1. Abre `/login` y entra en "¿Olvidaste tu contraseña?".
2. Escribe el correo del dueño del proyecto (debe tener una cuenta en **Usuarios**) y pulsa "Enviar enlace". Aparece
   el mensaje "Si el correo está registrado, te enviamos un enlace…".
3. Escribe un correo que no exista: debe aparecer **el mismo** mensaje.
4. Abre el enlace del correo: llegas a `/nueva-contrasenia`.
5. Escribe una contraseña débil o dos distintas: aparece el error y no se guarda nada.
6. Escribe una contraseña válida dos veces: vuelves a `/login` con "Tu contraseña se actualizó. Inicia sesión."
7. Comprueba que la contraseña anterior ya no funciona y que la nueva sí.
8. Abre otra vez el mismo enlace del correo: vuelves a `/login` con "El enlace no es válido o ya venció."
9. Abre `/auth/confirmar?token_hash=x&type=signup`: también "El enlace no es válido o ya venció."
10. Abre `/nueva-contrasenia` sin sesión y envía el formulario: "El enlace venció. Solicita uno nuevo."
11. Pide más enlaces seguidos: al pasar el límite de Supabase aparece "Se enviaron demasiados correos. Intenta de
    nuevo en unos minutos."
