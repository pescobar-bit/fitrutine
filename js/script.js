// Registra la PWA con una ruta relativa para que funcione en GitHub Pages.
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch((error) => {
      console.error("No se pudo registrar el service worker:", error);
    });
  });
}

// La primera clave guarda los nombres en este navegador; la segunda recuerda a qué cuenta pertenecen.
const dayNamesStorageKey = "fitrutine.dayNames.v1";
const dayNamesOwnerStorageKey = "fitrutine.dayNames.owner.v1";
// Se usan solo cuando todavía no hay una preferencia personalizada que recuperar.
const defaultDayNames = ["Día 1", "Día 2", "Día 3", "Día 4", "Día 5"];

// Prepara preferencias antes de la sesión para mostrar una interfaz usable mientras carga Supabase.
const synchronizeDayNames = setupEditableDayNames();
setupWorkoutBackupControls();

// Agrupa en el mismo contenedor todas las acciones secundarias del menú.
function ensureNavActions(nav) {
  let actions = nav.querySelector(".day-nav-actions");
  if (!actions) {
    actions = document.createElement("div");
    actions.className = "day-nav-actions";
    nav.append(actions);
  }
  return actions;
}

// Identifica qué día representa esta página y qué datos debe cargar/mostrar.
const workoutDay = document.querySelector(".dashboard").dataset.workoutDay;
const form = document.querySelector("#workout-form");
const exerciseField = document.querySelector("#exercise");
const exerciseSelect = document.createElement("select");
exerciseSelect.id = exerciseField.id;
exerciseSelect.name = exerciseField.name;
exerciseSelect.required = true;
exerciseField.replaceWith(exerciseSelect);
const historyList = document.querySelector("#history-list");
const message = document.querySelector("#form-message");
const dateInput = document.querySelector("#date");
const setsInput = document.querySelector("#sets");
const seriesInputList = document.querySelector("#series-inputs");
const routineForm = document.querySelector("#routine-form");
const routineInput = document.querySelector("#routine-exercise");
const routineList = document.querySelector("#routine-list");
const routineMessage = document.querySelector("#routine-message");
const routineStorageKey = `fitrutine.routine.v1.${workoutDay}`;
const workoutDayKeys = ["chest-back", "legs", "arms-shoulders", "day-4", "day-5"];
// La selección comienza en el día actual y se amplía solo si el usuario combina otros días.
const selectedHistoryDays = new Set([workoutDay]);
let allWorkouts = [];
let workouts = allWorkouts.filter((workout) => workout.day === workoutDay);
let workoutLoadPromise = null;
let workoutLoadUserId = null;
let loadedWorkoutUserId = null;
let workoutLoadGeneration = 0;
let plannedExercises = loadPlannedExercises();
let routineSyncPromise = Promise.resolve();
let loadedRoutineUserId = null;

// Conecta los eventos de autenticación y filtro después de tener disponibles los nodos de la página.
setupSupabaseAuth();
setupHistoryDayFilter();

// Propone hoy como fecha inicial y construye el contenido dinámico inicial.
dateInput.value = new Date().toISOString().slice(0, 10);
renderSeriesInputs();
renderWorkouts();
renderRoutine();

setsInput.addEventListener("input", renderSeriesInputs);

// Convierte el formulario dinámico en un registro validado antes de persistirlo.
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;

  const formData = new FormData(form);
  const workout = {
    day: workoutDay,
    exercise: String(formData.get("exercise")).trim(),
    series: [...seriesInputList.querySelectorAll(".series-input-row")].map((row) => ({
      weight: Number(row.querySelector('[name="set-weight"]').value),
      reps: Number(row.querySelector('[name="set-reps"]').value),
      type: row.querySelector('[name="set-type"]').value
    })),
    sets: Number(formData.get("sets")),
    date: String(formData.get("date"))
  };

  // Se valida también en JavaScript porque el formulario puede cambiar desde la interfaz.
  const validationError = validateWorkout(workout);
  if (validationError) {
    message.textContent = validationError;
    return;
  }

  message.textContent = "Guardando registro...";
  try {
    // Espera la carga inicial para no insertar y renderizar sobre datos todavía incompletos.
    await workoutLoadPromise;
    const savedWorkout = await saveWorkoutToDatabase(workout);
    allWorkouts.unshift(savedWorkout);
    workouts.unshift(savedWorkout);
    renderWorkouts();
    form.reset();
    dateInput.value = new Date().toISOString().slice(0, 10);
    document.querySelector("#sets").value = "3";
    renderSeriesInputs(false);
    document.querySelector("#exercise").focus();
    message.textContent = "Registro guardado.";
  } catch (error) {
    message.textContent = error.message || "No se pudo guardar el registro.";
  }
});

// Borra de Supabase el entrenamiento pulsado y actualiza la lista visible.
historyList.addEventListener("click", async (event) => {
  const deleteButton = event.target.closest("[data-delete-id]");
  if (!deleteButton) return;

  const deletedId = deleteButton.dataset.deleteId;
  message.textContent = "Eliminando registro...";
  try {
    await deleteWorkoutFromDatabase(deletedId);
    allWorkouts = allWorkouts.filter(({ id }) => id !== deletedId);
    workouts = workouts.filter(({ id }) => id !== deletedId);
    renderWorkouts();
    message.textContent = "Registro eliminado.";
  } catch (error) {
    message.textContent = error.message || "No se pudo eliminar el registro.";
  }
});

// Añade un ejercicio nuevo a la rutina del día actual.
routineForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await routineSyncPromise;
  const exercise = routineInput.value.trim();
  if (!exercise || exercise.length > 60) return;
  if (plannedExercises.some((planned) => planned.toLocaleLowerCase() === exercise.toLocaleLowerCase())) {
    routineMessage.textContent = "Ese ejercicio ya está en tu rutina.";
    return;
  }

  plannedExercises.push(exercise);
  savePlannedExercises();
  renderRoutine();
  document.querySelector("#exercise").value = exercise;
  routineForm.reset();
  routineInput.focus();
  routineMessage.textContent = "Guardando rutina...";
  try {
    await saveRoutineToDatabase();
    routineMessage.textContent = "Ejercicio añadido a tu rutina.";
  } catch (error) {
    routineMessage.textContent = error.message || "No se pudo guardar la rutina.";
  }
});

// Permite elegir un ejercicio de la rutina o quitarlo de ella.
routineList.addEventListener("click", async (event) => {
  await routineSyncPromise;
  const useButton = event.target.closest("[data-use-exercise]");
  if (useButton) {
    const exerciseInput = document.querySelector("#exercise");
    exerciseInput.value = useButton.dataset.useExercise;
    exerciseInput.focus();
    document.querySelector("#workout-form").scrollIntoView({ behavior: "smooth", block: "center" });
    routineMessage.textContent = `${useButton.dataset.useExercise} listo para registrar.`;
    return;
  }

  const removeButton = event.target.closest("[data-remove-exercise]");
  if (!removeButton) return;
  plannedExercises.splice(Number(removeButton.dataset.removeExercise), 1);
  savePlannedExercises();
  renderRoutine();
  routineMessage.textContent = "Guardando rutina...";
  try {
    await saveRoutineToDatabase();
    routineMessage.textContent = "Ejercicio eliminado de tu rutina.";
  } catch (error) {
    routineMessage.textContent = error.message || "No se pudo guardar la rutina.";
  }
});

// Descarga los datos de Supabase y transforma las series en el formato de la interfaz.
async function initializeDatabase(userId, generation) {
  try {
    const { data, error } = await supabaseClient
      .from("workouts")
      .select("id, day, exercise, date, created_at, workout_sets(id, position, weight, reps, type)")
      .order("date", { ascending: false })
      .order("created_at", { ascending: false });
    if (error) throw error;

    // Ignora resultados de una sesión anterior si el usuario cambió mientras esperaba la respuesta.
    if (generation !== workoutLoadGeneration) return;
    allWorkouts = data.map((workout) => {
      // La consulta relacional no garantiza orden; se restaura la posición guardada de cada serie.
      const series = [...workout.workout_sets]
        .sort((first, second) => first.position - second.position)
        .map(({ weight, reps, type }) => ({ weight, reps, type }));
      return { id: workout.id, day: workout.day, exercise: workout.exercise, sets: series.length, date: workout.date, series };
    });
    workouts = allWorkouts.filter((workout) => workout.day === workoutDay);
    loadedWorkoutUserId = userId;
    renderWorkouts();
    showMonthlyTrainingReminder(userId);
  } catch (error) {
    if (generation === workoutLoadGeneration) {
      message.textContent = error.message || "No se pudieron cargar los entrenamientos.";
    }
  }
}

// Carga los entrenamientos de la cuenta activa o limpia los datos al cerrar sesión.
function loadWorkoutsForSession(session) {
  const userId = session?.user?.id;
  if (!userId) {
    workoutLoadGeneration += 1;
    workoutLoadPromise = null;
    workoutLoadUserId = null;
    loadedWorkoutUserId = null;
    allWorkouts = [];
    workouts = [];
    renderWorkouts();
    return Promise.resolve();
  }

  // Reutiliza una carga en curso o completa para evitar peticiones duplicadas en el arranque.
  if (loadedWorkoutUserId === userId) return Promise.resolve();
  if (workoutLoadPromise && workoutLoadUserId === userId) return workoutLoadPromise;

  const generation = ++workoutLoadGeneration;
  workoutLoadUserId = userId;
  workoutLoadPromise = initializeDatabase(userId, generation).finally(() => {
    if (generation === workoutLoadGeneration) {
      workoutLoadPromise = null;
      workoutLoadUserId = null;
    }
  });
  return workoutLoadPromise;
}

// Guarda primero el entrenamiento y después sus series; revierte si falla una parte.
async function saveWorkoutToDatabase(workout, id = null) {
  try {
    const { data: savedWorkout, error: workoutError } = await supabaseClient
      .from("workouts")
      .insert({ ...(id ? { id } : {}), day: workout.day, exercise: workout.exercise, date: workout.date })
      .select("id, day, exercise, date")
      .single();
    if (workoutError) throw workoutError;

    const setRows = workout.series.map((series, index) => ({
      workout_id: savedWorkout.id,
      position: index + 1,
      weight: series.weight,
      reps: series.reps,
      type: series.type
    }));
    const { error: setsError } = await supabaseClient.from("workout_sets").insert(setRows);
    if (setsError) {
      // Si falla la segunda inserción, borra la cabecera para no dejar un entrenamiento incompleto.
      const { error: rollbackError } = await supabaseClient.from("workouts").delete().eq("id", savedWorkout.id);
      if (rollbackError) {
        throw new Error(`${setsError.message} Además, no se pudo borrar el registro incompleto: ${rollbackError.message}`);
      }
      throw setsError;
    }

    return { ...savedWorkout, sets: workout.series.length, series: workout.series };
  } catch (error) {
    throw error;
  }
}

// Elimina de Supabase un entrenamiento identificado por su ID.
async function deleteWorkoutFromDatabase(id) {
  try {
    const { error } = await supabaseClient.from("workouts").delete().eq("id", id);
    if (error) throw error;
  } catch (error) {
    throw error;
  }
}

// Comprueba que el ejercicio y cada serie respeten los límites permitidos.
function validateWorkout(workout) {
  const allowedTypes = ["Normal", "Al fallo", "Calentamiento", "Dropset"];
  if (!workout.exercise || workout.exercise.length > 60) return "El ejercicio debe tener entre 1 y 60 caracteres.";
  if (workout.series.length === 0) return "Añade al menos una serie.";
  for (const series of workout.series) {
    if (!Number.isFinite(series.weight) || series.weight < 0 || series.weight > 1000) {
      return "El peso debe estar entre 0 y 1000 kg.";
    }
    if (!Number.isInteger(series.reps) || series.reps < 1 || series.reps > 1000) {
      return "Las repeticiones deben estar entre 1 y 1000.";
    }
    if (!allowedTypes.includes(series.type)) return "El tipo de serie no es válido.";
  }
  return "";
}

// Añade al menú los controles para exportar todos los datos o importar una copia.
function setupWorkoutBackupControls() {
  const nav = document.querySelector(".day-nav");
  if (!nav) return;
  const actions = ensureNavActions(nav);

  if (!nav.querySelector("#export-database")) {
    const exportButton = document.createElement("button");
    exportButton.id = "export-database";
    exportButton.type = "button";
    exportButton.textContent = "Exportar";
    exportButton.setAttribute("aria-label", "Exportar entrenamientos como JSON");
    exportButton.addEventListener("click", exportWorkoutsToJson);
    actions.append(exportButton);
  }

  if (nav.querySelector("#import-database")) return;

  const importButton = document.createElement("button");
  importButton.id = "import-database";
  importButton.type = "button";
  importButton.textContent = "Importar";
  importButton.setAttribute("aria-label", "Importar entrenamientos desde JSON");

  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = ".json";
  fileInput.hidden = true;
  fileInput.addEventListener("change", async () => {
    const [file] = fileInput.files;
    if (file) await importWorkoutsFromJsonFile(file);
    fileInput.value = "";
  });

  importButton.addEventListener("click", () => fileInput.click());
  actions.append(importButton, fileInput);
}

// Descarga un JSON con todos los días o solo con los días seleccionados.
async function exportWorkoutsToJson(days = null, statusTarget = message) {
  const exportDays = days
    ? [...new Set(days)].filter((day) => workoutDayKeys.includes(day)).sort((first, second) => workoutDayKeys.indexOf(first) - workoutDayKeys.indexOf(second))
    : null;
  if (exportDays && exportDays.length === 0) {
    statusTarget.textContent = "Selecciona al menos un día para exportar.";
    return;
  }

  statusTarget.textContent = "Preparando la exportación...";
  try {
    const databaseWorkouts = [];
    // Lee en lotes para superar el límite de filas que devuelve una sola consulta de Supabase.
    for (let offset = 0; ; offset += 1000) {
      let query = supabaseClient
        .from("workouts")
        .select("id, day, exercise, date, created_at, workout_sets(position, weight, reps, type)");
      if (exportDays) query = query.in("day", exportDays);
      const { data, error } = await query
        .order("date", { ascending: false })
        .order("created_at", { ascending: false })
        .range(offset, offset + 999);
      if (error) throw error;
      databaseWorkouts.push(...data);
      if (data.length < 1000) break;
    }

    const backup = databaseWorkouts.map((workout) => {
      const series = [...workout.workout_sets]
        .sort((first, second) => first.position - second.position)
        .map(({ weight, reps, type }) => ({ weight, reps, type }));
      return {
        id: workout.id,
        day: workout.day,
        exercise: workout.exercise,
        sets: series.length,
        date: workout.date,
        series
      };
    });
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const downloadLink = document.createElement("a");
    downloadLink.href = url;
    const dayNumbers = exportDays?.map((day) => workoutDayKeys.indexOf(day) + 1);
    downloadLink.download = dayNumbers
      ? `fitrutine-dias-${dayNumbers.join("-")}.json`
      : "fitrutine-backup.json";
    document.body.append(downloadLink);
    downloadLink.click();
    downloadLink.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    const dayLabels = exportDays?.map((day) => {
      const index = workoutDayKeys.indexOf(day);
      return document.querySelector(`.day-nav [data-day-index="${index}"]`)?.textContent || `Día ${index + 1}`;
    });
    const daySummary = dayLabels ? ` de ${dayLabels.join(", ")}` : "";
    statusTarget.textContent = `Exportación completada: ${backup.length} registros${daySummary}.`;
  } catch (error) {
    statusTarget.textContent = error.message || "No se pudo exportar el archivo.";
  }
}

// Muestra una vez al mes un aviso si hubo entrenamientos durante el mes anterior.
function showMonthlyTrainingReminder(userId) {
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const storageKey = `fitrutine.monthly-reminder.v1.${userId}`;
  try {
    if (localStorage.getItem(storageKey) === currentMonth) return;
    localStorage.setItem(storageKey, currentMonth);
  } catch {
    return;
  }

  const previousMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const previousMonthKey = `${previousMonth.getFullYear()}-${String(previousMonth.getMonth() + 1).padStart(2, "0")}`;
  if (!allWorkouts.some(({ date }) => date.startsWith(previousMonthKey))) return;

  const dialog = document.createElement("dialog");
  dialog.className = "day-names-dialog monthly-reminder-dialog";
  dialog.setAttribute("aria-labelledby", "monthly-reminder-title");

  const form = document.createElement("form");
  form.method = "dialog";
  const heading = document.createElement("div");
  heading.className = "dialog-heading";
  const title = document.createElement("h2");
  title.id = "monthly-reminder-title";
  title.textContent = "¡Un mes más entrenando!";
  heading.append(title);

  const description = document.createElement("p");
  description.className = "monthly-reminder-copy";
  description.textContent = "Has registrado entrenamientos durante el mes pasado. Te recomendamos exportar una copia de todo tu historial y, cuando la hayas guardado, eliminar de la web los registros que ya no quieras conservar. No se borrará nada automáticamente.";

  const exportButton = document.createElement("button");
  exportButton.className = "submit-button";
  exportButton.type = "button";
  exportButton.textContent = "Exportar historial";
  const exportStatus = document.createElement("p");
  exportStatus.className = "form-message monthly-reminder-status";
  exportStatus.setAttribute("role", "status");
  exportStatus.setAttribute("aria-live", "polite");
  exportButton.addEventListener("click", async () => {
    await exportWorkoutsToJson();
    exportStatus.textContent = message.textContent;
  });

  const closeButton = document.createElement("button");
  closeButton.className = "dialog-close";
  closeButton.type = "submit";
  closeButton.textContent = "Ahora no";

  form.append(heading, description, exportButton, exportStatus, closeButton);
  dialog.append(form);
  document.body.append(dialog);
  dialog.showModal();
}

// Lee una copia JSON, valida sus registros y guarda los que todavía no existen.
async function importWorkoutsFromJsonFile(file) {
  // Limita memoria y tiempo de análisis antes de leer el archivo completo.
  if (file.size > 2 * 1024 * 1024) {
    message.textContent = "El archivo supera el límite de 2 MB.";
    return;
  }

  let importedWorkouts = [];
  let duplicateCount = 0;
  let invalidCount = 0;
  try {
    const parsedFile = JSON.parse(await file.text());
    if (!Array.isArray(parsedFile)) throw new Error("El archivo JSON debe contener un array de entrenamientos.");

    const validWorkouts = [];
    parsedFile.forEach((record) => {
      const workout = validateImportedWorkout(record);
      if (workout) validWorkouts.push(workout);
      else invalidCount += 1;
    });

    // Comprueba duplicados en lotes para evitar insertar IDs que ya existen en la cuenta.
    const existingIds = new Set();
    const idsToCheck = [...new Set(validWorkouts.map(({ id }) => id))];
    for (let offset = 0; offset < idsToCheck.length; offset += 500) {
      const idBatch = idsToCheck.slice(offset, offset + 500);
      const { data, error } = await supabaseClient.from("workouts").select("id").in("id", idBatch);
      if (error) throw error;
      data.forEach(({ id }) => existingIds.add(id));
    }

    // Inserta solo los registros nuevos y actualiza el conjunto para evitar duplicados dentro del archivo.
    for (const workout of validWorkouts) {
      if (existingIds.has(workout.id)) {
        duplicateCount += 1;
        continue;
      }
      importedWorkouts.push(await saveWorkoutToDatabase(workout, workout.id));
      existingIds.add(workout.id);
    }

    updateWorkoutsAfterImport(importedWorkouts);
    message.textContent = importSummary(importedWorkouts.length, duplicateCount, invalidCount);
  } catch (error) {
    updateWorkoutsAfterImport(importedWorkouts);
    message.textContent = `${importSummary(importedWorkouts.length, duplicateCount, invalidCount)} Error: ${error.message || "No se pudo leer o importar el archivo."}`;
  }
}

// Comprueba que un registro importado tenga fechas, series y valores válidos.
function validateImportedWorkout(record) {
  // Rechaza estructuras extrañas antes de acceder a propiedades o confiar en valores del JSON.
  if (!record || typeof record !== "object" || Array.isArray(record)) return null;
  if (typeof record.id !== "string" || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(record.id)) return null;
  if (typeof record.day !== "string" || !record.day.trim()) return null;
  if (typeof record.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(record.date)) return null;
  // Verifica que la fecha exista realmente; la expresión regular por sí sola aceptaría fechas imposibles.
  const parsedDate = new Date(`${record.date}T00:00:00.000Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== record.date) return null;
  if (!Array.isArray(record.series) || record.series.length === 0) return null;
  if (!Number.isInteger(record.sets) || record.sets !== record.series.length) return null;
  if (record.series.some((series) => !series || typeof series !== "object" || Array.isArray(series))) return null;

  const workout = {
    id: record.id,
    day: record.day.trim(),
    exercise: typeof record.exercise === "string" ? record.exercise.trim() : "",
    sets: record.series.length,
    date: record.date,
    series: record.series.map(({ weight, reps, type }) => ({ weight, reps, type }))
  };
  return validateWorkout(workout) ? null : workout;
}

// Incorpora los registros importados a la memoria y vuelve a pintar el historial.
function updateWorkoutsAfterImport(importedWorkouts) {
  if (importedWorkouts.length === 0) return;
  allWorkouts.unshift(...importedWorkouts);
  workouts = allWorkouts.filter((workout) => workout.day === workoutDay);
  renderWorkouts();
}

// Prepara el resumen con las cantidades importadas, duplicadas y descartadas.
function importSummary(importedCount, duplicateCount, invalidCount) {
  return `Importación: ${importedCount} importados, ${duplicateCount} omitidos por duplicados y ${invalidCount} omitidos por no ser válidos.`;
}

// Actualiza estadísticas e historial según el día actual y los días seleccionados.
function renderWorkouts() {
  historyList.replaceChildren();
  // El resumen corresponde al día actual; el historial puede combinar varios días elegidos.
  const historyWorkouts = allWorkouts.filter((workout) => selectedHistoryDays.has(workout.day));
  document.querySelector("#stat-records").textContent = String(workouts.length);
  document.querySelector("#stat-exercises").textContent = String(new Set(workouts.map(({ exercise }) => exercise.toLowerCase())).size);
  const maximumWeight = Math.max(0, ...workouts.flatMap(({ series }) => series.map(({ weight }) => weight)));
  document.querySelector("#stat-max").textContent = workouts.length
    ? formatWeight(maximumWeight)
    : "0";
  document.querySelector("#history-count").textContent = `${historyWorkouts.length} ${historyWorkouts.length === 1 ? "registro" : "registros"}`;
  renderExerciseSuggestions();

  if (historyWorkouts.length === 0) {
    const emptyState = document.createElement("div");
    emptyState.className = "empty-state";
    const title = document.createElement("strong");
    title.textContent = selectedHistoryDays.size ? "Aún no hay registros" : "Selecciona al menos un día";
    const description = document.createElement("p");
    description.textContent = selectedHistoryDays.size
      ? "Añade tu primer ejercicio para empezar a seguir tu progreso."
      : "Marca los días que quieres incluir en el historial.";
    emptyState.append(title, description);
    historyList.append(emptyState);
    return;
  }

  const sortedWorkouts = [...historyWorkouts].sort((first, second) => second.date.localeCompare(first.date));
  const dateGroups = new Map();

  sortedWorkouts.forEach((workout) => {
    if (!dateGroups.has(workout.date)) dateGroups.set(workout.date, []);
    dateGroups.get(workout.date).push(workout);
  });

  dateGroups.forEach((dateWorkouts, date) => {
    historyList.append(createDateGroup(date, dateWorkouts));
  });
}

// Crea las casillas para combinar días y el botón que exporta esa selección.
function setupHistoryDayFilter() {
  const filter = document.createElement("fieldset");
  filter.className = "history-day-filter";
  const legend = document.createElement("legend");
  legend.textContent = "Combinar días";
  filter.append(legend);

  document.querySelectorAll(".day-nav [data-day-index]").forEach((link) => {
    const index = Number(link.dataset.dayIndex);
    const day = workoutDayKeys[index];
    if (!day) return;

    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.dataset.historyDay = day;
    // Solo el día abierto empieza marcado; los demás se añaden a petición del usuario.
    checkbox.checked = day === workoutDay;
    label.append(checkbox, document.createTextNode(link.textContent));
    filter.append(label);
  });

  const exportButton = document.createElement("button");
  exportButton.className = "history-export-button";
  exportButton.type = "button";
  exportButton.textContent = "Exportar selección";
  exportButton.disabled = selectedHistoryDays.size === 0;
  exportButton.addEventListener("click", () => exportWorkoutsToJson([...selectedHistoryDays], exportStatus));
  const exportStatus = document.createElement("span");
  exportStatus.className = "history-export-status";
  exportStatus.setAttribute("role", "status");
  exportStatus.setAttribute("aria-live", "polite");
  filter.append(exportButton, exportStatus);

  historyList.before(filter);
  filter.addEventListener("change", (event) => {
    const checkbox = event.target.closest("input[data-history-day]");
    if (!checkbox) return;
    if (checkbox.checked) selectedHistoryDays.add(checkbox.dataset.historyDay);
    else selectedHistoryDays.delete(checkbox.dataset.historyDay);
    exportButton.disabled = selectedHistoryDays.size === 0;
    renderWorkouts();
  });
}

// Recupera del navegador la rutina guardada para el día actual.
function loadPlannedExercises() {
  try {
    // Una caché ausente o corrupta no debe impedir que el resto de la página arranque.
    const savedExercises = JSON.parse(localStorage.getItem(routineStorageKey) || "[]");
    return Array.isArray(savedExercises)
      ? savedExercises.filter((exercise) => typeof exercise === "string" && exercise.trim()).map((exercise) => exercise.trim())
      : [];
  } catch {
    return [];
  }
}

// Guarda en el navegador la rutina actual como copia local.
function savePlannedExercises() {
  try {
    localStorage.setItem(routineStorageKey, JSON.stringify(plannedExercises));
    return true;
  } catch {
    routineMessage.textContent = "No se pudo guardar la rutina en este navegador.";
    return false;
  }
}

// Guarda o actualiza en Supabase la rutina del usuario para este día.
async function saveRoutineToDatabase() {
  const { data: { session }, error: sessionError } = await supabaseClient.auth.getSession();
  if (sessionError) throw sessionError;
  if (!session?.user?.id) throw new Error("Inicia sesión para guardar tu rutina.");

  const { error } = await supabaseClient.from("routine_plans").upsert({
    user_id: session.user.id,
    day: workoutDay,
    exercises: plannedExercises,
    updated_at: new Date().toISOString()
  }, { onConflict: "user_id,day" });
  if (error) throw error;
}

// Carga desde Supabase la rutina del usuario y conserva una copia local.
async function loadRoutineFromDatabase(session) {
  const { data, error } = await supabaseClient
    .from("routine_plans")
    .select("exercises")
    .eq("user_id", session.user.id)
    .eq("day", workoutDay)
    .maybeSingle();
  if (error) throw error;

  if (data) {
    // La versión remota prevalece para compartir la misma rutina en otros dispositivos.
    plannedExercises = Array.isArray(data.exercises)
      ? data.exercises.filter((exercise) => typeof exercise === "string" && exercise.trim()).map((exercise) => exercise.trim())
      : [];
  } else if (plannedExercises.length) {
    // Migra la copia local antigua solo si el usuario aún no tiene una rutina remota para este día.
    await saveRoutineToDatabase();
  }

  savePlannedExercises();
  renderRoutine();
}

// Evita cargas repetidas y sincroniza la rutina con la cuenta iniciada.
function synchronizeRoutine(session) {
  const userId = session?.user?.id;
  if (!userId) {
    loadedRoutineUserId = null;
    return Promise.resolve();
  }
  if (loadedRoutineUserId === userId) return routineSyncPromise;

  loadedRoutineUserId = userId;
  routineSyncPromise = loadRoutineFromDatabase(session).catch((error) => {
    loadedRoutineUserId = null;
    routineMessage.textContent = error.message || "No se pudo cargar la rutina desde Supabase.";
  });
  return routineSyncPromise;
}

// Dibuja la rutina en pantalla y actualiza las opciones del formulario.
function renderRoutine() {
  routineList.replaceChildren();
  document.querySelector("#routine-count").textContent = `${plannedExercises.length} ${plannedExercises.length === 1 ? "ejercicio" : "ejercicios"}`;
  const exerciseSelect = document.querySelector("#exercise");
  const selectedExercise = exerciseSelect.value;
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.disabled = true;
  placeholder.selected = true;
  placeholder.textContent = plannedExercises.length ? "Selecciona un ejercicio" : "Añade ejercicios a tu rutina";
  exerciseSelect.replaceChildren(placeholder);
  plannedExercises.forEach((exercise) => {
    const option = document.createElement("option");
    option.value = exercise;
    option.textContent = exercise;
    exerciseSelect.append(option);
  });
  if (plannedExercises.includes(selectedExercise)) exerciseSelect.value = selectedExercise;

  if (plannedExercises.length === 0) {
    const emptyState = document.createElement("p");
    emptyState.className = "routine-empty-state";
    emptyState.textContent = "Todavía no has añadido ejercicios a este día.";
    routineList.append(emptyState);
    return;
  }

  plannedExercises.forEach((exercise, index) => {
    const item = document.createElement("div");
    item.className = "routine-item";
    const name = document.createElement("span");
    name.className = "routine-exercise-name";
    name.textContent = exercise;

    const actions = document.createElement("div");
    actions.className = "routine-actions";
    const useButton = document.createElement("button");
    useButton.className = "routine-use-button";
    useButton.type = "button";
    useButton.dataset.useExercise = exercise;
    useButton.textContent = "Registrar";
    const removeButton = document.createElement("button");
    removeButton.className = "delete-button routine-remove-button";
    removeButton.type = "button";
    removeButton.dataset.removeExercise = String(index);
    removeButton.setAttribute("aria-label", `Eliminar ${exercise} de la rutina`);
    removeButton.title = "Eliminar de la rutina";
    removeButton.textContent = "×";
    actions.append(useButton, removeButton);
    item.append(name, actions);
    routineList.append(item);
  });
}

// Añade al autocompletado los ejercicios registrados en el día actual.
function renderExerciseSuggestions() {
  const suggestions = document.querySelector("#exercise-suggestions");
  const exercises = [...new Set(allWorkouts
    .filter((workout) => workout.day === workoutDay)
    .map(({ exercise }) => exercise.trim())
    .filter(Boolean))];
  suggestions.replaceChildren(...exercises.map((exercise) => {
    const option = document.createElement("option");
    option.value = exercise;
    return option;
  }));
}

// Construye el bloque del historial que reúne los ejercicios de una fecha.
function createDateGroup(date, dateWorkouts) {
  const group = document.createElement("section");
  group.className = "week-group";

  const heading = document.createElement("div");
  heading.className = "week-heading";
  const title = document.createElement("h3");
  title.className = "week-title";
  title.textContent = `Entreno · ${formatDate(date)}`;
  const summary = document.createElement("span");
  summary.className = "week-summary";
  const exerciseLabel = dateWorkouts.length === 1 ? "ejercicio" : "ejercicios";
  const maximumWeight = Math.max(...dateWorkouts.flatMap(({ series }) => series.map(({ weight }) => weight)));
  summary.textContent = `${dateWorkouts.length} ${exerciseLabel} · Máximo ${formatWeight(maximumWeight)} kg`;
  heading.append(title, summary);
  group.append(heading);

  dateWorkouts.forEach((workout) => group.append(createWorkoutEntry(workout)));
  return group;
}

// Construye la tarjeta con el ejercicio, sus series y su botón para borrarlo.
function createWorkoutEntry(workout) {
  const entry = document.createElement("article");
  entry.className = "workout-entry";

  const details = document.createElement("div");
  const name = document.createElement("h3");
  name.className = "entry-name";
  name.textContent = workout.exercise;
  const description = document.createElement("p");
  description.className = "entry-details";
  const dayIndex = workoutDayKeys.indexOf(workout.day);
  const dayLink = document.querySelector(`.day-nav [data-day-index="${dayIndex}"]`);
  const dayLabel = dayLink?.textContent || `Día ${dayIndex + 1}`;
  description.textContent = `${dayLabel} · ${workout.series.length} series · ${formatDate(workout.date)}`;
  const seriesDetails = document.createElement("div");
  seriesDetails.className = "entry-weights";
  workout.series.forEach(({ weight, reps, type }, index) => {
    const seriesDetail = document.createElement("span");
    seriesDetail.className = "entry-weight";
    seriesDetail.textContent = `S${index + 1} · ${type || "Normal"} · ${formatWeight(weight)} kg · ${reps} reps`;
    seriesDetails.append(seriesDetail);
  });
  details.append(name, description, seriesDetails);

  const deleteButton = document.createElement("button");
  deleteButton.className = "delete-button";
  deleteButton.type = "button";
  deleteButton.dataset.deleteId = workout.id;
  deleteButton.setAttribute("aria-label", `Eliminar registro de ${workout.exercise}`);
  deleteButton.title = "Eliminar registro";
  deleteButton.textContent = "×";

  entry.append(details, deleteButton);
  return entry;
}

// Reconstruye los campos de serie cuando cambia su cantidad, conservando valores escritos.
function renderSeriesInputs(preserveValues = true) {
  const previousValues = preserveValues
    ? [...seriesInputList.querySelectorAll(".series-input-row")].map((row) => ({
      weight: row.querySelector('[name="set-weight"]').value,
      reps: row.querySelector('[name="set-reps"]').value,
      type: row.querySelector('[name="set-type"]')?.value || "Normal"
    }))
    : [];
  const count = Math.min(Number(setsInput.value) || 0, Number(setsInput.max));
  seriesInputList.replaceChildren();

  for (let index = 0; index < count; index += 1) {
    const row = document.createElement("div");
    row.className = "series-input-row";

    const title = document.createElement("div");
    title.className = "series-row-title";

    const titleText = document.createElement("span");
    titleText.textContent = `Serie ${index + 1}`;

    const typeLabel = document.createElement("label");
    typeLabel.className = "series-type-field";
    typeLabel.setAttribute("aria-label", `Tipo de la serie ${index + 1}`);

    const typeSelect = document.createElement("select");
    typeSelect.name = "set-type";
    ["Normal", "Al fallo", "Calentamiento", "Dropset"].forEach((type) => {
      const option = document.createElement("option");
      option.value = type;
      option.textContent = type;
      typeSelect.append(option);
    });
    typeSelect.value = previousValues[index]?.type || "Normal";
    typeLabel.append(typeSelect);
    title.append(titleText, typeLabel);

    const weightLabel = createSeriesField("Peso (kg)", "set-weight", "0", "1000", "0.1", previousValues[index]?.weight || "");
    const repsLabel = createSeriesField("Repeticiones", "set-reps", "1", "1000", "1", previousValues[index]?.reps || "");
    row.append(title, weightLabel, repsLabel);
    seriesInputList.append(row);
  }
}

// Crea una etiqueta y un campo numérico para los datos de una serie.
function createSeriesField(labelText, name, min, max, step, value) {
  const label = document.createElement("label");
  label.className = "field";
  label.textContent = labelText;

  const input = document.createElement("input");
  input.type = "number";
  input.name = name;
  input.min = min;
  input.max = max;
  input.step = step;
  input.placeholder = name === "set-weight" ? "Ej. 60" : "Ej. 10";
  input.required = true;
  input.value = value;
  label.append(input);
  return label;
}

// Formatea un peso con las convenciones numéricas de España.
function formatWeight(weight) {
  return new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 }).format(weight);
}

// Gestiona el inicio/cierre de sesión y sincroniza los datos asociados a cada cuenta.
function setupSupabaseAuth() {
  const nav = document.querySelector(".day-nav");
  const loginDialog = document.querySelector("#login-dialog");
  const loginForm = document.querySelector("#login-form");
  const loginMessage = document.querySelector("#login-message");

  if (!nav || !loginDialog || !loginForm || typeof supabaseClient === "undefined") return;

  // Crea el boton compartido en la segunda fila de todos los dias.
  const actions = ensureNavActions(nav);
  const logoutButton = document.createElement("button");
  logoutButton.id = "logout-button";
  logoutButton.type = "button";
  logoutButton.textContent = "Cerrar sesión";
  logoutButton.hidden = true;
  actions.append(logoutButton);

  // Muestra u oculta las opciones de sesión según el estado de autenticación.
  function updateAuthState(session) {
    if (session) {
      logoutButton.hidden = false;
      if (loginDialog.open) loginDialog.close();
      if (loginMessage) loginMessage.textContent = "";
      return;
    }

    logoutButton.hidden = true;
    if (!loginDialog.open) loginDialog.showModal();
  }

  // Recupera una sesión existente para no pedir credenciales en cada visita.
  (async () => {
    try {
      const { data, error } = await supabaseClient.auth.getSession();
      if (error) throw error;
      updateAuthState(data.session);
      // Descarga preferencias remotas antes de continuar con las rutinas de la cuenta.
      await synchronizeDayNames(data.session);
      loadWorkoutsForSession(data.session);
      synchronizeRoutine(data.session);
    } catch (error) {
      document.querySelector("#form-message").textContent = error.message || "No se pudo comprobar la sesión.";
    }
  })();

  // Reacciona a inicio, cierre y renovación automática sin bloquear el callback de Auth.
  supabaseClient.auth.onAuthStateChange((event, session) => {
    updateAuthState(session);
    // La microtarea deja que Supabase termine su callback interno antes de hacer consultas nuevas.
    queueMicrotask(() => {
      synchronizeDayNames(session);
      synchronizeRoutine(session);
      if (event === "INITIAL_SESSION" || event === "SIGNED_IN") {
        loadWorkoutsForSession(session);
      } else if (event === "SIGNED_OUT") {
        loadWorkoutsForSession(null);
      }
    });
  });

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!loginForm.reportValidity()) return;

    const formData = new FormData(loginForm);
    const email = String(formData.get("email")).trim();
    const password = String(formData.get("password"));
    if (loginMessage) loginMessage.textContent = "Iniciando sesión...";

    try {
      const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) throw error;
      loginForm.reset();
    } catch (error) {
      const errorMessage = error.message || "No se pudo iniciar sesión.";
      if (loginMessage) loginMessage.textContent = errorMessage;
      message.textContent = errorMessage;
    }
  });

  logoutButton.addEventListener("click", async () => {
    try {
      const { error } = await supabaseClient.auth.signOut();
      if (error) throw error;
    } catch (error) {
      document.querySelector("#form-message").textContent = error.message || "No se pudo cerrar la sesión.";
    }
  });
}

// Carga los nombres locales primero y devuelve la función que los sincroniza tras autenticar.
function setupEditableDayNames() {
  const nav = document.querySelector(".day-nav");
  if (!nav) return () => Promise.resolve();

  // Este indicador distingue una preferencia guardada de los valores por defecto de una instalación nueva.
  let hasSavedLocalNames = false;
  let dayNames;
  try {
    // Se conserva una lista válida incluso si coincide con nombres antiguos conocidos: podría ser intencional.
    const storedNames = JSON.parse(localStorage.getItem(dayNamesStorageKey) || "[]");
    hasSavedLocalNames = Array.isArray(storedNames) && storedNames.length === defaultDayNames.length
      && storedNames.every((name) => typeof name === "string");
    dayNames = hasSavedLocalNames ? normalizeDayNames(storedNames) : [...defaultDayNames];
  } catch {
    dayNames = [...defaultDayNames];
  }

  const pageTitle = document.querySelector("#page-title");
  const dashboard = document.querySelector(".dashboard");
  let namesMessage;
  // Evita pedir la misma preferencia más de una vez durante el arranque de Auth.
  let syncUserId = null;
  let syncPromise = Promise.resolve();

  // Actualiza menú, título principal y título de pestaña desde una única lista.
  function applyDayNames(names) {
    nav.querySelectorAll("[data-day-index]").forEach((link) => {
      link.textContent = names[Number(link.dataset.dayIndex)];
    });

    if (pageTitle && dashboard) {
      const pageIndex = Number(dashboard.dataset.dayIndex);
      if (Number.isInteger(pageIndex)) {
        pageTitle.replaceChildren(document.createTextNode(names[pageIndex]), document.createElement("span"));
        pageTitle.lastElementChild.textContent = ".";
      }
    }

    document.title = `FitRutine | ${names[Number(dashboard?.dataset.dayIndex)] || "Entrenamiento"}`;
  }

  // Mantiene la interfaz funcional sin red y prepara la lista para migrarla si hace falta.
  function saveNamesLocally(names) {
    localStorage.setItem(dayNamesStorageKey, JSON.stringify(names));
    dayNames = names;
    hasSavedLocalNames = true;
    applyDayNames(names);
  }

  // Persiste una lista en la fila de preferencias propia del usuario autenticado.
  async function saveNamesToDatabase(names, session) {
    const { error } = await supabaseClient.from("user_preferences").upsert({
      user_id: session.user.id,
      day_names: names,
      updated_at: new Date().toISOString()
    }, { onConflict: "user_id" });
    if (error) throw error;
    localStorage.setItem(dayNamesOwnerStorageKey, session.user.id);
  }

  // El servidor es la fuente compartida; la copia local solo migra si no hay valor remoto.
  async function synchronizeNames(session) {
    const userId = session?.user?.id;
    if (!userId) {
      syncUserId = null;
      return;
    }
    if (syncUserId === userId) return syncPromise;

    syncUserId = userId;
    syncPromise = (async () => {
      const { data, error } = await supabaseClient
        .from("user_preferences")
        .select("day_names")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw error;

      if (data) {
        // Prioriza la preferencia de la cuenta para corregir dispositivos con una caché desactualizada.
        const remoteNames = normalizeDayNames(data.day_names);
        if (!remoteNames) throw new Error("La configuración de nombres de días guardada en Supabase no es válida.");
        saveNamesLocally(remoteNames);
        localStorage.setItem(dayNamesOwnerStorageKey, userId);
        return;
      }

      // No se migra una preferencia etiquetada como perteneciente a otra cuenta.
      const localOwnerId = localStorage.getItem(dayNamesOwnerStorageKey);
      const canMigrateLocalNames = hasSavedLocalNames && (!localOwnerId || localOwnerId === userId);
      if (canMigrateLocalNames) {
        // Solo una configuración previamente guardada se puede subir: los valores por defecto no pisan datos.
        await saveNamesToDatabase(dayNames, session);
        return;
      }

      dayNames = [...defaultDayNames];
      applyDayNames(dayNames);
    })().catch((error) => {
      // Permite reintentar en la siguiente llamada y muestra el error en la interfaz.
      syncUserId = null;
      const errorMessage = error.message || "No se pudieron sincronizar los nombres de los días.";
      if (namesMessage) namesMessage.textContent = `No se pudieron sincronizar los nombres: ${errorMessage}`;
      const formMessage = document.querySelector("#form-message");
      if (formMessage) formMessage.textContent = errorMessage;
    });

    return syncPromise;
  }

  applyDayNames(dayNames);

  const editButton = nav.querySelector("#edit-day-names");
  const dialog = document.querySelector("#day-names-dialog");
  if (editButton) ensureNavActions(nav).append(editButton);
  if (!editButton || !dialog) return synchronizeNames;

  const form = dialog.querySelector("#day-names-form");
  // Informa si la copia remota falla, aunque los nombres sigan guardados localmente.
  namesMessage = document.createElement("p");
  namesMessage.className = "form-message";
  namesMessage.setAttribute("role", "status");
  namesMessage.setAttribute("aria-live", "polite");
  form.append(namesMessage);
  dialog.querySelector("[data-close-dialog]").addEventListener("click", () => dialog.close());

  editButton.addEventListener("click", () => {
    namesMessage.textContent = "";
    form.querySelectorAll(".day-name-fields input").forEach((input, index) => {
      input.value = dayNames[index];
    });
    form.querySelector(".submit-button").textContent = "Guardar nombres";
    dialog.showModal();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const names = [...form.querySelectorAll(".day-name-fields input")].map((input, index) =>
      input.value.trim() || defaultDayNames[index]
    );

    // Guarda primero en el dispositivo para no perder la edición si no hay conexión.
    try {
      saveNamesLocally(names);
    } catch {
      namesMessage.textContent = "No se pudieron guardar los nombres en este dispositivo.";
      return;
    }

    // Si hay sesión, confirma también la escritura remota antes de cerrar el diálogo.
    try {
      const { data, error } = await supabaseClient.auth.getSession();
      if (error) throw error;
      if (data.session?.user?.id) {
        await saveNamesToDatabase(names, data.session);
      } else {
        localStorage.removeItem(dayNamesOwnerStorageKey);
      }
      namesMessage.textContent = data.session
        ? "Nombres guardados y sincronizados con tu cuenta."
        : "Nombres guardados en este dispositivo. Inicia sesión para sincronizarlos.";
      dialog.close();
    } catch (error) {
      namesMessage.textContent = `Guardados en este dispositivo, pero no se pudieron sincronizar: ${error.message || "error desconocido."}`;
    }
  });

  return synchronizeNames;
}

function normalizeDayNames(names) {
  // Rechaza estructuras inesperadas antes de usar datos recibidos desde JSON o la base de datos.
  if (!Array.isArray(names) || names.length !== defaultDayNames.length
    || !names.every((name) => typeof name === "string")) return null;
  return names.map((name, index) => name.trim() || defaultDayNames[index]);
}

// Convierte una fecha AAAA-MM-DD a un formato legible en español.
function formatDate(date) {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric" })
    .format(new Date(year, month - 1, day));
}