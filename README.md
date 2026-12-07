# Goya Ask

Herramienta de participación en vivo del ecosistema GOYA (OIT Colombia). El instructor crea una sesión con preguntas y comparte un QR. Los participantes responden desde el celular y los resultados aparecen en tiempo real. Al final, todo se exporta a Google Sheets o a CSV.

## Arquitectura

| Pieza | Servicio | Para qué |
|---|---|---|
| Página web (HTML, CSS y JS en un solo archivo) | **Vercel** | Publica la app con HTTPS en `https://TU-PROYECTO.vercel.app` o en tu dominio. |
| Inicio de sesión | **Firebase Authentication** | Usuario y contraseña, Google (opcional) y acceso anónimo de los participantes. |
| Base de datos en tiempo real | **Cloud Firestore** | Usuarios, sesiones, preguntas y respuestas, protegidos por `firestore.rules`. |
| Exportar e importar | **Google Sheets API** | Enviar respuestas a una hoja e importar usuarios desde una hoja. |

Vercel solo sirve la página: no hay servidor propio que mantener. Los datos y la seguridad viven en Firebase, cuyo plan gratuito Spark no pide tarjeta.

## Contenido de esta carpeta

```
goya-ask/
├── public/
│   └── index.html            ← la aplicación completa
├── scripts/
│   └── build-config.mjs      ← genera public/config.js con las variables de entorno de Vercel
├── vercel.json               ← configuración de Vercel (carpeta de salida y cabeceras de seguridad)
├── package.json
├── firestore.rules           ← reglas de seguridad de la base de datos
├── firebase.json             ← solo si prefieres publicar las reglas con la terminal
├── .env.example              ← lista de variables de entorno
└── .gitignore
```

La configuración de Firebase **no se escribe en el código**: se guarda en las variables de entorno de Vercel, y en cada despliegue `build-config.mjs` crea `public/config.js` con ellas. Si faltan las variables, la app muestra la pantalla «Falta la configuración» con la lista de lo que hay que definir.

---

## 1. Cómo funciona la seguridad

| Perfil | Cómo entra | Qué puede hacer |
|---|---|---|
| **Administrador principal** (`jcardenasruiz`) | Su usuario está en la variable `GOYA_SUPER_ADMINS` de Vercel y en `firestore.rules`; su cuenta se crea una sola vez en Firebase Authentication | Todo lo del administrador. Es el primer administrador y no se le puede quitar el acceso desde la app. |
| **Administrador** | Usuario y contraseña (o Google, si su usuario es un correo de Google) | Crea usuarios con contraseña, perfil y vigencia; los edita, desactiva o elimina; aprueba solicitudes; importa usuarios desde Google Sheets; descarga la lista completa de usuarios; ve, edita y presenta todas las sesiones. |
| **Instructor** | Igual | Crea, edita, presenta y exporta **solo sus propias** sesiones, y puede cambiar su contraseña. |
| **Persona sin acceso** | Solo con Google | Ve "Aún no tienes acceso" y puede pedirlo con un botón. |
| **Participante** | Escanea el QR, sin cuenta (sesión anónima) | Se une a una sesión y responde mientras la pregunta está abierta. |

**Cada usuario tiene:** usuario, nombre, contraseña, perfil (Administrador o Instructor), estado (activo o inactivo), **fecha de inicio** y **fecha de finalización**. Además se registran el último ingreso, quién lo creó y quién lo modificó por última vez.

**Al iniciar sesión se validan tres cosas:**
1. Que el usuario y la contraseña sean correctos. Esto lo hace Firebase Authentication; las contraseñas nunca se guardan en la base de datos ni en la app.
2. Que el usuario esté activo.
3. Que la fecha de hoy esté entre su fecha de inicio y su fecha de finalización, ambas incluidas.

Si falla el punto 2 o el 3, la persona ve un mensaje claro: "Tu acceso está desactivado", "Tu acceso aún no comienza" o "Tu acceso venció". La validación de estado y fechas está **también en las reglas de Firestore**, que se ejecutan en los servidores de Google con la hora del servidor. Por eso no sirve cambiar la hora del computador ni modificar la página.

**Nombres de usuario:** un usuario como `jcardenasruiz` se guarda internamente en Firebase como `jcardenasruiz@TU-PROYECTO.firebaseapp.com`, un dominio de tu propio proyecto al que nunca se envían correos. La persona solo escribe `jcardenas`. Si el usuario es un correo de Google, la persona también puede entrar con "Continuar con Google".

**Contraseñas:** el administrador asigna la contraseña al crear el usuario (con un botón para generar una segura) y se la entrega por un canal seguro. Cada usuario puede cambiar la suya en **Cuenta → Cambiar mi contraseña**. Para asignar una nueva a quien la olvidó:
- Si su usuario es un correo, en **Editar usuario** hay un botón **Enviar correo para restablecerla**.
- Si es un nombre de usuario, el plan gratuito no permite que la app cambie contraseñas ajenas. Elimina su cuenta en *Firebase → Authentication* (menú ⋮ → Eliminar) y vuelve a crearlo con **Nuevo usuario**, usando el mismo usuario y una contraseña nueva. Su perfil, su vigencia y sus sesiones se conservan.

**Lista de usuarios descargable:** en **Administración → Descargar usuarios** obtienes un CSV, que abre en Excel o Google Sheets, con todas las columnas: usuario, nombre, correo de acceso, perfil, estado, activo, fecha de inicio, fecha de finalización, último ingreso, creado, creado por, última actualización y actualizado por. Las contraseñas nunca se incluyen.

**Google Sheets:** sirve para **cargar o sincronizar** usuarios en bloque. Columnas: `usuario | nombre | perfil | inicio | fin | contraseña`. La primera fila es de encabezados y las fechas pueden ir como 2026-12-31 o 31/12/2026. Los permisos siempre los da Firestore, no la hoja.

---

## 2. Preparar Firebase (unos 15 minutos)

### 2.1 Crear el proyecto
1. Entra a <https://console.firebase.google.com> y haz clic en **Crear un proyecto**, por ejemplo `goya-ask`. Puedes desactivar Google Analytics.
2. En la página del proyecto, haz clic en el ícono **Web `</>`**, ponle de apodo *Goya Ask* y **no** marques Firebase Hosting.
3. Deja abierta la pantalla con el bloque `firebaseConfig`: sus valores van en las variables de Vercel del paso 3.3. La `apiKey` de Firebase no es secreta, porque solo identifica el proyecto; la seguridad la dan las reglas.

### 2.2 Activar el inicio de sesión
En **Compilación → Authentication → Comenzar → Método de acceso**:
1. **Correo electrónico/contraseña** (obligatorio): activa solo la primera opción.
2. **Anónimo** (obligatorio): es para los participantes del QR.
3. **Google** (opcional): para usuarios cuyo usuario sea un correo de Google y para importar o exportar con Google Sheets.

En **Authentication → Configuración → Dominios autorizados**, haz clic en **Agregar dominio** y agrega:
- `TU-PROYECTO.vercel.app`, la dirección que te dará Vercel (paso 3). Puedes agregarla después del primer despliegue.
- Tu dominio propio, si lo vas a usar (por ejemplo `ask.goya-oit.org`).

Sin esto, el inicio de sesión con Google falla con el error `auth/unauthorized-domain`.

### 2.3 Crear la base de datos y publicar las reglas
1. Ve a **Compilación → Firestore Database → Crear base de datos**, elige la ubicación **`southamerica-east1` (São Paulo)** y el **modo de producción**.
2. Abre el archivo `firestore.rules` y cambia las **dos líneas marcadas**, reemplazando `TU-PROYECTO` por el ID de tu proyecto (el mismo de `authDomain`):
   ```
   function AUTH_DOMAIN()  { return 'TU-PROYECTO.firebaseapp.com'; }
   function SUPER_ADMINS() { return ['jcardenasruiz@TU-PROYECTO.firebaseapp.com']; }
   ```
   Si no estás seguro de los valores, haz primero el despliegue en Vercel (paso 3): su registro muestra estas dos líneas ya listas para copiar.
3. En **Firestore Database → Reglas**, borra lo que haya, pega **todo** el contenido de `firestore.rules` y haz clic en **Publicar**.

### 2.4 Habilitar Google Sheets (opcional, para importar y exportar)
1. En <https://console.cloud.google.com>, con el mismo proyecto, ve a **APIs y servicios → Biblioteca → Google Sheets API → Habilitar**.
2. En **Pantalla de consentimiento de OAuth**, elige tipo *Externo*, nombre *Goya Ask* y agrega como **usuarios de prueba** a los administradores que usarán Sheets.

---

## 3. Publicar en Vercel (unos 10 minutos)

### 3.1 Subir el código a GitHub
1. Crea un repositorio en <https://github.com/new>, por ejemplo `goya-ask`. Puede ser privado.
2. Sube el contenido de esta carpeta. Desde la web de GitHub: **Add file → Upload files**, arrastra todo (incluidas las carpetas `public` y `scripts`) y haz clic en **Commit changes**. Si el explorador oculta `.gitignore`, no pasa nada: es opcional.
   Por terminal sería:
   ```bash
   git init && git add . && git commit -m "Goya Ask"
   git branch -M main
   git remote add origin https://github.com/TU-USUARIO/goya-ask.git
   git push -u origin main
   ```

### 3.2 Importar el proyecto en Vercel
1. Entra a <https://vercel.com>, inicia sesión con GitHub y haz clic en **Add New… → Project**.
2. Elige el repositorio `goya-ask` y haz clic en **Import**.
3. Vercel leerá `vercel.json`. Verifica que quede así:
   - **Framework Preset:** Other
   - **Build Command:** `node scripts/build-config.mjs`
   - **Output Directory:** `public`

### 3.3 Definir las variables de entorno
Antes de desplegar, despliega **Environment Variables** y agrega una por una. Los valores salen del `firebaseConfig` del paso 2.1:

| Variable | Valor | Ejemplo |
|---|---|---|
| `GOYA_FIREBASE_API_KEY` | `apiKey` | `AIzaSy…` |
| `GOYA_FIREBASE_AUTH_DOMAIN` | `authDomain` | `goya-ask-1a2b3.firebaseapp.com` |
| `GOYA_FIREBASE_PROJECT_ID` | `projectId` | `goya-ask-1a2b3` |
| `GOYA_FIREBASE_APP_ID` | `appId` | `1:1234567890:web:abc123` |
| `GOYA_FIREBASE_STORAGE_BUCKET` | `storageBucket` (opcional) | `goya-ask-1a2b3.appspot.com` |
| `GOYA_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` (opcional) | `1234567890` |
| `GOYA_SUPER_ADMINS` | Usuario del administrador principal. Varios, separados por comas | `jcardenasruiz` |
| `GOYA_PUBLIC_URL` | Opcional: solo si usas dominio propio; es la dirección que va en el QR | `https://ask.goya-oit.org` |

En el archivo `.env.example` está la misma lista.

### 3.4 Desplegar
1. Haz clic en **Deploy**. En menos de un minuto verás **Congratulations** y la dirección, por ejemplo `https://goya-ask.vercel.app`.
2. En los registros del despliegue (**Deployments → el despliegue → Building**) debe aparecer:
   ```
   ✅ config.js generado para el proyecto Firebase "goya-ask-1a2b3".
   📋 Copia estas dos líneas en firestore.rules (Firebase → Firestore → Reglas):
       function AUTH_DOMAIN()  { return 'goya-ask-1a2b3.firebaseapp.com'; }
       function SUPER_ADMINS() { return ['jcardenasruiz@goya-ask-1a2b3.firebaseapp.com']; }
   👤 Crea al administrador en Firebase → Authentication → Agregar usuario con el correo jcardenasruiz@goya-ask-1a2b3.firebaseapp.com
   ```
   Usa esas líneas en el paso 2.3 si aún no publicaste las reglas.
   Si en cambio dice `Faltan variables…`, revisa los nombres en **Settings → Environment Variables** y vuelve a desplegar desde **Deployments → ⋯ → Redeploy**. Las variables solo se aplican en despliegues nuevos.
3. Si no lo hiciste antes, agrega esa dirección `.vercel.app` en los **Dominios autorizados** de Firebase (paso 2.2).

### 3.5 Primer ingreso
1. **Crea la cuenta del administrador principal (una sola vez).** En *Firebase → Authentication → Usuarios → Agregar usuario*:
   - **Correo:** `jcardenasruiz@TU-PROYECTO.firebaseapp.com`, el mismo que muestra el registro de Vercel.
   - **Contraseña:** la que se entregó por un canal privado. Por seguridad, **no la escribas en este README ni en el repositorio**.
2. Abre la dirección de Vercel y entra con el usuario **`jcardenasruiz`** y esa contraseña. La primera vez, Goya Ask te registra como administrador principal, con vigencia hasta 2099.
3. Cambia la contraseña en **Cuenta → Cambiar mi contraseña** y, si quieres, escribe tu nombre completo con el ícono ✏️ de tu fila en **Administración**.
4. En **Administración**, crea los usuarios con **Nuevo usuario** o impórtalos desde Google Sheets.
5. Prueba con tu celular: crea una sesión, preséntala y escanea el QR o escribe el código en la página principal.

---

## 4. Actualizaciones
Cada cambio que subas a GitHub (por ejemplo, un nuevo `public/index.html`) se publica **solo** en Vercel en menos de un minuto. Si cambias `firestore.rules`, vuelve a pegarlo en **Firestore → Reglas → Publicar**.

**Alternativa sin GitHub:** con [Node.js](https://nodejs.org) instalado, dentro de esta carpeta:
```bash
npx vercel            # la primera vez: inicia sesión y crea el proyecto
npx vercel env add GOYA_FIREBASE_API_KEY    # repite para cada variable
npx vercel --prod     # publica en producción
```

## 5. Dominio propio (opcional, por ejemplo `ask.goya-oit.org`)
1. En Vercel, ve a **Settings → Domains → Add**, escribe el subdominio y crea el registro DNS que te indique (un `CNAME` hacia `cname.vercel-dns.com`) con quien administra `goya-oit.org`.
2. Agrega el dominio en **Firebase → Authentication → Configuración → Dominios autorizados**.
3. Define `GOYA_PUBLIC_URL=https://ask.goya-oit.org` en Vercel y vuelve a desplegar.

## 6. Costos y condiciones de uso
- **Firebase Spark (gratis):** cada día incluye 50 000 lecturas y 20 000 escrituras en Firestore. Una clase de 40 personas con 10 preguntas usa unos pocos miles. Si se supera el límite, el servicio se pausa hasta el día siguiente; nunca hay cobros sin tarjeta.
- **Vercel:** el plan **Hobby** es gratis, pero sus condiciones lo limitan a uso **personal o no comercial**. Para un uso institucional u organizacional, lo más seguro es el plan **Pro** o consultarlo con Vercel. Otra opción gratuita es publicar la misma página en **Firebase Hosting**: cambia solo el lugar donde se sirve el `index.html`, porque Firestore y Authentication ya son de Firebase.

## 7. Seguridad aplicada en el despliegue
- HTTPS obligatorio (`Strict-Transport-Security`) y cabeceras `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` y `Permissions-Policy`, configuradas en `vercel.json`.
- `config.js` no queda en caché, para que un cambio de variables se aplique de inmediato.
- Las contraseñas las gestiona Firebase Authentication, nunca la app ni la base de datos.
- Los permisos y la vigencia de cada usuario los validan las reglas de Firestore en los servidores de Google.

## 8. Si ya habías desplegado una versión anterior
La versión anterior funcionaba en **modo demostración**: guardaba todo solo en el navegador de quien la abría. Por eso los celulares no encontraban las sesiones al escanear el QR o escribir el código. Para pasar a esta versión:
1. Reemplaza en GitHub los archivos de esta carpeta (como mínimo `public/index.html`, `scripts/build-config.mjs` y `firestore.rules`).
2. Completa la parte de Firebase (paso 2) y las variables de entorno en Vercel (paso 3.3).
3. Vuelve a desplegar desde **Deployments → ⋯ → Redeploy**.
4. Haz el **primer ingreso** (paso 3.5).

Los datos de ejemplo de la versión anterior (usuarios, sesiones y respuestas de prueba) vivían solo en el navegador y no pasan a esta versión: Goya Ask arranca limpio.

## 9. Solución de problemas
| Lo que ves | Qué hacer |
|---|---|
| «Falta la configuración» | Faltan variables en Vercel. Defínelas (paso 3.3) y vuelve a desplegar. |
| «Usuario o contraseña incorrectos» con `jcardenasruiz` | Verifica que la cuenta exista en *Authentication → Usuarios* con el correo exacto `jcardenasruiz@TU-PROYECTO.firebaseapp.com`. |
| Entra, pero dice «Aún no tienes acceso» o se queda en «Revisando tu acceso…» | Las dos líneas de `firestore.rules` no coinciden con tu proyecto o las reglas no se publicaron. |
| El celular dice «No encontramos la sesión» | Revisa que el método **Anónimo** esté activo en Authentication y que el código sea el de una sesión existente. |
| «Continuar con Google» muestra `auth/unauthorized-domain` | Agrega el dominio de Vercel en *Authentication → Configuración → Dominios autorizados*. |
