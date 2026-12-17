# SlideSyncollection

Presentaciones en vivo para clase: el docente navega las diapositivas y cada alumno las ve en su celular al instante.

**Demo:** https://slidesyncollection.vercel.app

## Funciones

- Sincronización en tiempo real con Supabase Realtime
- Encuestas por diapositiva con resultados en vivo
- Reacciones flotantes y confeti programado
- Alumnos sin registro: entran con QR o código de 6 letras
- Sesiones privadas con contraseña, notas del orador y modo proyector
- Tres minijuegos para mantener la atención
- Acepta presentaciones Reveal.js o HTML con separadores

## Stack

Next.js, React, TypeScript, Tailwind CSS, Supabase (Postgres con RLS y Realtime), GSAP y Zod.

## Desarrollo local

1. Crea un proyecto en Supabase y ejecuta `supabase/schema.sql`.
2. Crea `.env.local`:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_ANON_KEY=
   ```

3. Instala y arranca:

   ```sh
   npm install
   npm run dev
   ```

## Licencia

[MIT](LICENSE)
