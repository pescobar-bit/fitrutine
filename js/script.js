const storageKey = "fitrutine.workouts.v1";
const dayNamesStorageKey = "fitrutine.dayNames.v1";
const defaultDayNames = ["Día 1", "Día 2", "Día 3", "Día 4", "Día 5"];

setupEditableDayNames();

const workoutDay = document.querySelector(".dashboard").dataset.workoutDay;
const form = document.querySelector("#workout-form");
const historyList = document.querySelector("#history-list");
const message = document.querySelector("#form-message");
const dateInput = document.querySelector("#date");
const setsInput = document.querySelector("#sets");
const seriesInputList = document.querySelector("#series-inputs");
let allWorkouts = loadWorkouts();
let workouts = allWorkouts.filter((workout) => workout.day === workoutDay);

dateInput.value = new Date().toISOString().slice(0, 10);
renderSeriesInputs();
renderWorkouts();
initializeDatabase();

setsInput.addEventListener("input", renderSeriesInputs);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;

  const formData = new FormData(form);
  const workout = {
    id: crypto.randomUUID(),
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

  allWorkouts.unshift(workout);
  workouts.unshift(workout);
  saveWorkouts();
  await saveWorkoutToDatabase(workout);
  renderWorkouts();
  form.reset();
  dateInput.value = new Date().toISOString().slice(0, 10);
  document.querySelector("#sets").value = "3";
  renderSeriesInputs(false);
  document.querySelector("#exercise").focus();
  message.textContent = "Registro guardado.";
});

historyList.addEventListener("click", async (event) => {
  const deleteButton = event.target.closest("[data-delete-id]");
  if (!deleteButton) return;

  const deletedId = deleteButton.dataset.deleteId;
  allWorkouts = allWorkouts.filter(({ id }) => id !== deletedId);
  workouts = workouts.filter(({ id }) => id !== deletedId);
  saveWorkouts();
  await deleteWorkoutFromDatabase(deletedId);
  renderWorkouts();
  message.textContent = "Registro eliminado.";
});

function loadWorkouts() {
  try {
    const storedWorkouts = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (!Array.isArray(storedWorkouts)) return [];
    return storedWorkouts.filter((workout) =>
      workout && typeof workout.id === "string" && typeof workout.exercise === "string" &&
      typeof workout.date === "string"
    ).map((workout) => {
      let series = Array.isArray(workout.series)
        ? workout.series.filter((set) => Number.isFinite(set.weight) && Number.isFinite(set.reps))
        : [];

      series = series.map((set) => ({
        ...set,
        type: ["Normal", "Al fallo", "Calentamiento", "Dropset"].includes(set.type) ? set.type : "Normal"
      }));

      if (series.length === 0 && Array.isArray(workout.setWeights) && Number.isFinite(workout.reps)) {
        series = workout.setWeights
          .filter(Number.isFinite)
          .map((weight) => ({ weight, reps: workout.reps }));
      }

      if (series.length === 0 && Number.isFinite(workout.weight) && Number.isFinite(workout.reps) && Number.isFinite(workout.sets)) {
        series = Array(workout.sets).fill(null).map(() => ({ weight: workout.weight, reps: workout.reps }));
      }

      return { ...workout, series, sets: series.length, day: workout.day || "chest-back" };
    }).filter((workout) => workout.series.length > 0);
  } catch {
    return [];
  }
}

async function initializeDatabase() {
  try {
    const response = await fetch("/api/workouts");
    if (!response.ok) throw new Error("No se pudo conectar a SQLite");

    const databaseWorkouts = await response.json();
    const cachedWorkouts = loadWorkouts();

    if (databaseWorkouts.length === 0 && cachedWorkouts.length > 0) {
      await fetch("/api/workouts/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cachedWorkouts)
      });
      allWorkouts = cachedWorkouts;
    } else {
      allWorkouts = databaseWorkouts;
    }

    localStorage.setItem(storageKey, JSON.stringify(allWorkouts));
    workouts = allWorkouts.filter((workout) => workout.day === workoutDay);
    renderWorkouts();
  } catch {
    message.textContent = "SQLite no está disponible. Usando caché del navegador.";
  }
}

async function saveWorkoutToDatabase(workout) {
  try {
    await fetch("/api/workouts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(workout)
    });
  } catch {
    message.textContent = "Registro guardado en caché; la base no respondió.";
  }
}

async function deleteWorkoutFromDatabase(id) {
  try {
    await fetch(`/api/workouts/${encodeURIComponent(id)}`, { method: "DELETE" });
  } catch {
    message.textContent = "Registro eliminado de caché; la base no respondió.";
  }
}

function saveWorkouts() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(allWorkouts));
  } catch {
    message.textContent = "No se pudo guardar en este navegador.";
  }
}

function renderWorkouts() {
  historyList.replaceChildren();
  document.querySelector("#stat-records").textContent = String(workouts.length);
  document.querySelector("#stat-exercises").textContent = String(new Set(workouts.map(({ exercise }) => exercise.toLowerCase())).size);
  const maximumWeight = Math.max(0, ...workouts.flatMap(({ series }) => series.map(({ weight }) => weight)));
  document.querySelector("#stat-max").textContent = workouts.length
    ? formatWeight(maximumWeight)
    : "0";
  document.querySelector("#history-count").textContent = `${workouts.length} ${workouts.length === 1 ? "registro" : "registros"}`;

  if (workouts.length === 0) {
    const emptyState = document.createElement("div");
    emptyState.className = "empty-state";
    const title = document.createElement("strong");
    title.textContent = "Aún no hay registros";
    const description = document.createElement("p");
    description.textContent = "Añade tu primer ejercicio para empezar a seguir tu progreso.";
    emptyState.append(title, description);
    historyList.append(emptyState);
    return;
  }

  const firstWorkoutDate = allWorkouts.map(({ date }) => date).sort()[0];
  const firstWeekStart = startOfWeek(firstWorkoutDate);
  const sortedWorkouts = [...workouts].sort((first, second) => first.date.localeCompare(second.date));
  const weeklyGroups = new Map();

  sortedWorkouts.forEach((workout) => {
    const weekNumber = getWeekNumber(workout.date, firstWeekStart);
    if (!weeklyGroups.has(weekNumber)) weeklyGroups.set(weekNumber, []);
    weeklyGroups.get(weekNumber).push(workout);
  });

  weeklyGroups.forEach((weekWorkouts, weekNumber) => {
    historyList.append(createWeekGroup(weekNumber, weekWorkouts));
  });
}

function createWeekGroup(weekNumber, weekWorkouts) {
  const group = document.createElement("section");
  group.className = "week-group";

  const heading = document.createElement("div");
  heading.className = "week-heading";
  const title = document.createElement("h3");
  title.className = "week-title";
  title.textContent = `Semana ${weekNumber}`;
  const summary = document.createElement("span");
  summary.className = "week-summary";
  const recordLabel = weekWorkouts.length === 1 ? "registro" : "registros";
  const maximumWeight = Math.max(...weekWorkouts.flatMap(({ series }) => series.map(({ weight }) => weight)));
  summary.textContent = `${weekWorkouts.length} ${recordLabel} · Máximo ${formatWeight(maximumWeight)} kg`;
  heading.append(title, summary);
  group.append(heading);

  weekWorkouts.forEach((workout) => group.append(createWorkoutEntry(workout)));
  return group;
}

function createWorkoutEntry(workout) {
  const entry = document.createElement("article");
  entry.className = "workout-entry";

  const details = document.createElement("div");
  const name = document.createElement("h3");
  name.className = "entry-name";
  name.textContent = workout.exercise;
  const description = document.createElement("p");
  description.className = "entry-details";
  description.textContent = `${workout.series.length} series · ${formatDate(workout.date)}`;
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

    const weightLabel = createSeriesField("Peso (kg)", "set-weight", "0.1", "1000", "0.1", previousValues[index]?.weight || "");
    const repsLabel = createSeriesField("Repeticiones", "set-reps", "1", "1000", "1", previousValues[index]?.reps || "");
    row.append(title, weightLabel, repsLabel);
    seriesInputList.append(row);
  }
}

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

function formatWeight(weight) {
  return new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 }).format(weight);
}

function startOfWeek(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const daysSinceMonday = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - daysSinceMonday);
  return date;
}

function getWeekNumber(dateString, firstWeekStart) {
  const weekStart = startOfWeek(dateString);
  const millisecondsPerWeek = 7 * 24 * 60 * 60 * 1000;
  return Math.floor((weekStart.getTime() - firstWeekStart.getTime()) / millisecondsPerWeek) + 1;
}

function setupEditableDayNames() {
  const nav = document.querySelector(".day-nav");
  if (!nav) return;

  let dayNames;
  try {
    const storedNames = JSON.parse(localStorage.getItem(dayNamesStorageKey) || "[]");
    const legacyNames = ["Pecho y espalda", "Pierna", "Brazo y hombro", "Día 4", "Día 5"];
    const namesMatchLegacy = Array.isArray(storedNames) && storedNames.length === 5
      && storedNames.every((name, index) => String(name).trim() === legacyNames[index]);

    dayNames = namesMatchLegacy
      ? [...defaultDayNames]
      : (Array.isArray(storedNames) && storedNames.length === 5
        ? storedNames.map((name, index) => String(name).trim() || defaultDayNames[index])
        : [...defaultDayNames]);
  } catch {
    dayNames = [...defaultDayNames];
  }

  nav.querySelectorAll("[data-day-index]").forEach((link) => {
    const index = Number(link.dataset.dayIndex);
    link.textContent = dayNames[index];
  });

  const pageTitle = document.querySelector("#page-title");
  const dashboard = document.querySelector(".dashboard");
  if (pageTitle && dashboard) {
    const pageIndex = Number(dashboard.dataset.dayIndex);
    if (Number.isInteger(pageIndex)) {
      pageTitle.replaceChildren(document.createTextNode(dayNames[pageIndex]), document.createElement("span"));
      pageTitle.lastElementChild.textContent = ".";
    }
  }

  document.title = `FitRutine | ${dayNames[Number(document.querySelector(".dashboard")?.dataset.dayIndex)] || "Entrenamiento"}`;

  if (!nav.querySelector("#export-database")) {
    const exportButton = document.createElement("button");
    exportButton.id = "export-database";
    exportButton.type = "button";
    exportButton.textContent = "Exportar";
    exportButton.setAttribute("aria-label", "Exportar base de datos como JSON");
    exportButton.addEventListener("click", () => {
      window.location.href = "/api/export";
    });
    nav.append(exportButton);
  }

  const editButton = nav.querySelector("#edit-day-names");
  const dialog = document.querySelector("#day-names-dialog");
  if (!editButton || !dialog) return;

  const form = dialog.querySelector("#day-names-form");
  dialog.querySelector("[data-close-dialog]").addEventListener("click", () => dialog.close());

  editButton.addEventListener("click", () => {
    form.querySelectorAll(".day-name-fields input").forEach((input, index) => {
      input.value = dayNames[index];
    });
    dialog.showModal();
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const names = [...form.querySelectorAll(".day-name-fields input")].map((input, index) =>
      input.value.trim() || defaultDayNames[index]
    );
    localStorage.setItem(dayNamesStorageKey, JSON.stringify(names));
    dialog.close();

    nav.querySelectorAll("[data-day-index]").forEach((link) => {
      const index = Number(link.dataset.dayIndex);
      link.textContent = names[index];
    });

    if (pageTitle && dashboard) {
      const pageIndex = Number(dashboard.dataset.dayIndex);
      if (Number.isInteger(pageIndex)) {
        pageTitle.replaceChildren(document.createTextNode(names[pageIndex]), document.createElement("span"));
        pageTitle.lastElementChild.textContent = ".";
        document.title = `FitRutine | ${names[pageIndex]}`;
      }
    }
  });
}

function formatDate(date) {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric" })
    .format(new Date(year, month - 1, day));
}