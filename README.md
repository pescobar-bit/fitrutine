# FitRutine

Aplicación web para registrar entrenamientos y pesos de gimnasio. Permite organizar cinco días, personalizar sus nombres, guardar rutinas, registrar series y consultar el progreso.

Autor: Pol Escobar Juarez

## Qué hace la web

- Muestra cinco páginas de entrenamiento: `dia-1.html` a `dia-5.html`.
- Permite cambiar los nombres de los días desde **Editar días**.
- Guarda una rutina de ejercicios por cada día usando `localStorage`.
- Registra ejercicio, fecha, número de series, peso, repeticiones y tipo de serie.
- Calcula registros, ejercicios diferentes y carga máxima del día seleccionado.
- Agrupa el historial por fecha y permite eliminar registros.
- Permite iniciar y cerrar sesión con Supabase.
- Permite exportar los datos a JSON e importar una copia previa.
- Se adapta a ordenador y móvil mediante CSS responsive.

## Cambios recientes documentados

### Nombres editables de los días

Los nombres personalizados se sincronizan con Supabase para la cuenta iniciada y se guardan también en `localStorage` como caché local. Al iniciar sesión en otro dispositivo, se cargan los nombres de la cuenta. Si todavía no hay preferencias remotas, una lista personalizada local se migra; un dispositivo nuevo con los nombres por defecto no sobrescribe la configuración.

Clave utilizada:

```text
fitrutine.dayNames.v1
```

La función `setupEditableDayNames()` de `js/script.js` realiza estos pasos:

1. Lee la lista guardada desde `localStorage`.
2. Si no existe una lista válida, usa `Día 1` hasta `Día 5`.
3. Sustituye el texto de los enlaces según su `data-day-index`.
4. Cambia también el título de la página y el título de la pestaña.
5. Al pulsar el botón, coloca los nombres actuales dentro de los campos del diálogo.
6. Al guardar, limpia espacios vacíos, actualiza la caché local y, si hay una sesión activa, sincroniza la lista con Supabase.
7. Al iniciar sesión, descarga las preferencias de la cuenta; los nombres personalizados locales se migran si aún no existen preferencias remotas.
8. Actualiza inmediatamente los enlaces y el título sin recargar.

La tabla `user_preferences` almacena una lista de cinco nombres por cuenta. El esquema y las políticas RLS están en `supabase-schema.sql`.

Los diálogos de todas las páginas tienen `aria-labelledby` y un título identificado por `id`, como `day-names-title` o `login-title`. Esto soluciona los errores de accesibilidad de los elementos `<dialog>`.

### Menú en móvil

En pantallas estrechas, la navegación mantiene los días en una fila desplazable horizontalmente, de modo que no ocupa toda la altura de la página.

El menú muestra:

```text
Día 1 · Día 2 · Día 3 · Día 4 · Día 5 · Editar días · Exportar · Importar · Cerrar sesión
```

**Cerrar sesión** puede no aparecer si todavía no existe una sesión iniciada.

Elementos y responsabilidades:

- `.day-nav`: contiene los enlaces y el contenedor de acciones.
- `.day-nav-actions`: agrupa Editar días, Exportar, Importar y Cerrar sesión.
- `ensureNavActions()` crea `.day-nav-actions` si todavía no existe.
- `setupEditableDayNames()` crea o usa el botón **Editar días** y abre el diálogo.
- `setupWorkoutBackupControls()` crea **Exportar** e **Importar**.
- `setupSupabaseAuth()` crea **Cerrar sesión** y lo muestra solo con una sesión activa.

Fragmento principal del CSS:

```css
@media (max-width: 600px) {
  .day-nav {
    display: flex;
    overflow-x: auto;
  }
}
```

## Tecnologías utilizadas

- **HTML:** estructura de las páginas y formularios.
- **CSS:** diseño oscuro, componentes, navegación y responsive.
- **JavaScript:** interacciones, validaciones, renderizado y comunicación con Supabase.
- **Supabase:** autenticación y base de datos PostgreSQL.
- **Python:** servidor local y compatibilidad con SQLite.
- **GitHub Pages:** alojamiento estático de la web publicada.

## Estructura de archivos

```text
fitrutine/
├── index.html             Redirige a dia-1.html
├── dia-1.html ... dia-5.html Páginas de cada día
├── contacte.html          Información de contacto
├── gracies.html           Página de confirmación
├── css/styles.css         Estilos de toda la web
├── js/script.js           Lógica principal de la aplicación
├── js/supabase-config.js  URL y clave pública de Supabase
├── server.py              Servidor local y endpoints SQLite antiguos
└── README.md              Documentación del proyecto
```

## Flujo general de funcionamiento

1. El navegador carga una página `dia-*.html` y sus recursos CSS/JavaScript.
2. `script.js` obtiene el día desde `data-workout-day` del elemento `.dashboard`.
3. `supabase-config.js` crea el cliente público `supabaseClient`.
4. `setupSupabaseAuth()` comprueba si hay una sesión iniciada y controla el login.
5. `initializeDatabase()` consulta los entrenamientos desde Supabase.
6. El usuario crea una rutina o registra una serie desde los formularios.
7. `saveWorkoutToDatabase()` guarda primero el entrenamiento y después sus series.
8. `renderWorkouts()` actualiza estadísticas e historial sin recargar la página.
9. Exportar e importar usan el mismo modelo de datos en formato JSON.

## Identificadores de los cinco días

| Página | Valor `data-workout-day` |
|---|---|
| Día 1 | `chest-back` |
| Día 2 | `legs` |
| Día 3 | `arms-shoulders` |
| Día 4 | `day-4` |
| Día 5 | `day-5` |

## Funcionamiento de `js/script.js`

- `ensureNavActions()` crea el contenedor de acciones secundarias del menú.
- `setupEditableDayNames()` carga y guarda los nombres personalizados en `localStorage`.
- `setupSupabaseAuth()` abre el login, conserva la sesión y controla el cierre de sesión.
- `initializeDatabase()` descarga entrenamientos y sus series desde Supabase.
- `saveWorkoutToDatabase()` inserta el entrenamiento y después sus series.
- `deleteWorkoutFromDatabase()` elimina un entrenamiento de Supabase.
- `validateWorkout()` valida peso, repeticiones y tipos de serie.
- `setupWorkoutBackupControls()` crea los botones Exportar e Importar.
- `exportWorkoutsToJson()` descarga todos los datos como `fitrutine-backup.json`.
- `importWorkoutsFromJsonFile()` valida, evita duplicados e importa registros JSON.
- `renderWorkouts()` actualiza estadísticas, grupos por fecha e historial.
- `renderSeriesInputs()` crea dinámicamente los campos de cada serie.
- `renderRoutine()` muestra la rutina planificada del día.
- `formatDate()` y `formatWeight()` formatean fecha y peso para España.

## Modelo de datos

```javascript
{
  id: "uuid",
  day: "chest-back",
  exercise: "Press banca",
  sets: 3,
  date: "2026-12-09",
  series: [
    { weight: 60, reps: 10, type: "Normal" },
    { weight: 60, reps: 8, type: "Al fallo" }
  ]
}
```

- `day` identifica el día de entrenamiento.
- `exercise` contiene el nombre del ejercicio.
- `sets` coincide con la cantidad de elementos de `series`.
- `date` usa formato ISO `AAAA-MM-DD`.
- `series` contiene peso, repeticiones y tipo de cada serie.

## Base de datos de Supabase

La aplicación actual usa las tablas siguientes:

- `workouts`: `id`, `day`, `exercise`, `date`, `created_at`.
- `workout_sets`: `id`, `workout_id`, `position`, `weight`, `reps`, `type`.
- `routine_plans`: `user_id`, `day`, `exercises` (JSON), `updated_at`.
- `user_preferences`: `user_id`, `day_names` (JSON), `updated_at`.

`workout_id` relaciona cada serie con su entrenamiento. Las políticas Row Level Security deben permitir únicamente las operaciones previstas por el usuario autenticado.

Ejecuta el contenido actualizado de `supabase-schema.sql` en el SQL Editor de Supabase para crear `routine_plans`, `user_preferences` y sus políticas RLS. Si ya ejecutaste una versión anterior, vuelve a ejecutar este archivo para añadir la tabla de preferencias. La aplicación sincroniza las rutinas por usuario y día y los nombres personalizados por cuenta.

## Rutinas y caché local

La rutina se guarda en Supabase por usuario y día. También se conserva una copia en `localStorage` para cargar la interfaz rápidamente:

```text
fitrutine.routine.v1.chest-back
fitrutine.routine.v1.legs
fitrutine.routine.v1.arms-shoulders
fitrutine.routine.v1.day-4
fitrutine.routine.v1.day-5
```

Los nombres personalizados se guardan en Supabase y se copian en `fitrutine.dayNames.v1`. Limpiar los datos del navegador elimina la caché local, pero no las preferencias, entrenamientos ni rutinas almacenados en Supabase.

## Exportar e importar

**Exportar** crea `fitrutine-backup.json` con todos los registros disponibles. **Importar** acepta un máximo de 2 MB y valida UUID, día, fecha, series, peso, repeticiones y tipo. Los UUID existentes se omiten para evitar duplicados.

## Sistema visual responsive

- `:root` define colores y variables globales.
- `.topbar` contiene la marca y el texto superior.
- `.day-nav` contiene los enlaces de los días.
- `.day-nav-actions` muestra Editar, Exportar, Importar y Cerrar sesión debajo.
- `.dashboard` limita el ancho principal de la página.
- `.stats` muestra registros, ejercicios y carga máxima.
- `.content-grid` coloca el formulario y el historial en columnas.
- Las media queries reorganizan paneles y menú en pantallas pequeñas.

La segunda fila se consigue con `flex-wrap: wrap` y `flex: 0 0 100%` en `.day-nav-actions`.

## Desarrollo local

Ejecuta el servidor web desde la carpeta del proyecto:

```powershell
& "$env:LocalAppData\Programs\Python\Python312\python.exe" server.py
```

Después abre: http://127.0.0.1:5500/dia-1.html

El inicio de sesión, los entrenamientos, las series y las rutinas se almacenan en Supabase. La configuración del cliente está en `js/supabase-config.js` y las tablas utilizan Row Level Security.

El servidor Python todavía crea `fitrutine.db` y mantiene endpoints SQLite antiguos. Sin embargo, el flujo actual de entrenamientos y las funciones **Exportar** e **Importar** usan Supabase directamente desde el navegador.

`fitrutine.db` y `__pycache__/` quedan excluidos del repositorio porque contienen datos locales y archivos generados.

## Publicación en GitHub Pages

GitHub Pages sirve HTML, CSS y JavaScript, pero no ejecuta `server.py`. La web publicada continúa usando Supabase para autenticación, datos de entrenamientos y las funciones de exportación e importación.

## Web publicada
https://pescobar-bit.github.io/fitrutine/

## Autor
Pol Escobar Juarez