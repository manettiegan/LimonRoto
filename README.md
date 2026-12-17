# 🍋 LimonRoto · App de pedidos

App web para el celular: pedidos, gastos, resumen mensual y reparto 50/50.
No necesita instalar nada para programar: son archivos HTML, CSS y JavaScript.

## Probar ahora (modo prueba)
Si `js/config.js` está vacío, la app funciona en **modo prueba**: guarda los datos solo en el teléfono donde la abras.

## Ponerla en marcha para los dos (una sola vez, ~15 min)

### 1. Base de datos (Supabase, gratis)
1. Crea una cuenta en https://supabase.com y un proyecto nuevo (región: Europa).
2. Ve a **SQL Editor → New query**, pega el contenido de `supabase/schema.sql` y pulsa **Run**.
3. Ve a **Authentication → Users → Add user → Create new user** y crea **un usuario para cada uno**
   (email + contraseña, marca "Auto Confirm User").
4. Ve a **Authentication → Sign In / Providers** y **desactiva "Allow new users to sign up"**,
   para que nadie más pueda crear una cuenta.
5. Ve a **Project Settings → API** y copia **Project URL** y la clave **anon public**.
6. Pégalas en `js/config.js`.

### 2. Publicarla (GitHub Pages, gratis)
1. Sube esta carpeta a un repositorio de GitHub.
2. En el repositorio: **Settings → Pages → Source: Deploy from a branch → main / (root) → Save**.
3. En un minuto tendrás la dirección: `https://TU-USUARIO.github.io/NOMBRE-REPO/`.

### 3. Instalarla en el celular
- **iPhone (Safari):** abre la dirección → botón Compartir → **Añadir a pantalla de inicio**.
- **Android (Chrome):** abre la dirección → menú ⋮ → **Instalar aplicación**.

Luego, en **Ajustes**, pongan sus nombres y elijan "En este teléfono soy…".

## Cómo modificarla
| Quiero cambiar… | Dónde |
|---|---|
| Precios, nombres, % de reparto, mensaje de WhatsApp | Dentro de la app → **Ajustes** |
| Colores | `css/styles.css` (arriba del todo, en `:root`) |
| Categorías de gastos | `js/app.js` → `CATEGORIAS` |
| Estados de pedido | `js/app.js` → `ESTADOS` (y en `supabase/schema.sql`) |
| Logo / ícono | carpeta `icons/` |

## Cómo se calcula
- **Cobrado:** pedidos pagados (no cancelados) del mes de su fecha de entrega.
- **Gastos:** gastos reales anotados en ese mes.
- **Ganancia:** cobrado − gastos. Se reparte según el % de Ajustes.
- **Quién le pasa a quién:** cada uno tiene lo que recibió por Bizum menos lo que pagó en gastos;
  la app calcula cuánto debe pasar uno al otro para que cada uno quede con su parte.
- **Costo estimado** (pies × 10 €): solo de referencia, no se resta.
