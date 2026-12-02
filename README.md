# AppVoluntariado • Sistema de Voluntariado Universitario UNAMAD

Plataforma integral de gestión y participación en programas de voluntariado de la **Universidad Nacional Amazónica de Madre de Dios (DPSEU - UNAMAD)**, conectada en tiempo real mediante **Firebase Authentication** y **Cloud Firestore Enterprise**.

## Estructura del Proyecto

- **`VoluntariadosApp/`** — Aplicación móvil nativa para **Android (Kotlin)** donde los estudiantes inician sesión o se registran con su código universitario, exploran convocatorias activas, se inscriben en tiempo real y consultan sus horas de proyección social.
- **`web-admin/`** — Panel administrativo web en **React + Vite** para registrar, editar y gestionar programas de voluntariado (por facultades y escuelas profesionales de la UNAMAD), supervisar cupos, visualizar estudiantes inscritos y **exportar reportes oficiales en PDF** con la nómina de participantes.
- **`firebase/`** — Reglas de seguridad (`firestore.rules`), índices compuestos (`firestore.indexes.json`) y configuración de base de datos (`voluntariados-db`).
- **`VoluntariadosUNAMAD.apk`** — Instalador Android compilado listo para descargar e instalar directamente en dispositivos móviles.

## Ejecución del Panel Web Administrativo

```bash
cd web-admin
npm install
npm run dev
```

El panel estará disponible en `http://localhost:5173/`.

## Compilación de la App Móvil Android

Abrir la carpeta `VoluntariadosApp` en **Android Studio** y ejecutar la configuración `app`, o compilar por consola:

```bash
cd VoluntariadosApp
./gradlew assembleDebug
```
