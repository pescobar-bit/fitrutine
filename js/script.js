const storageKey = "fitrutine.workouts.v1";
const form = document.querySelector("#workout-form");
const historyList = document.querySelector("#history-list");
const message = document.querySelector("#form-message");
const dateInput = document.querySelector("#date");
let workouts = loadWorkouts();

dateInput.value = new Date().toISOString().slice(0, 10);
renderWorkouts();

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;

  const formData = new FormData(form);
  const workout = {
    id: crypto.randomUUID(),
    exercise: String(formData.get("exercise")).trim(),
    weight: Number(formData.get("weight")),
    reps: Number(formData.get("reps")),
    sets: Number(formData.get("sets")),
    date: String(formData.get("date"))
  };

  workouts.unshift(workout);
  saveWorkouts();
  renderWorkouts();
  form.reset();
  dateInput.value = new Date().toISOString().slice(0, 10);
  document.querySelector("#sets").value = "3";
  document.querySelector("#exercise").focus();
  message.textContent = "Registro guardado.";
});

historyList.addEventListener("click", (event) => {
  const deleteButton = event.target.closest("[data-delete-id]");
  if (!deleteButton) return;

  workouts = workouts.filter(({ id }) => id !== deleteButton.dataset.deleteId);
  saveWorkouts();
  renderWorkouts();
  message.textContent = "Registro eliminado.";
});

function loadWorkouts() {
  try {
    const storedWorkouts = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (!Array.isArray(storedWorkouts)) return [];
    return storedWorkouts.filter((workout) =>
      workout && typeof workout.id === "string" && typeof workout.exercise === "string" &&
      Number.isFinite(workout.weight) && Number.isFinite(workout.reps) &&
      Number.isFinite(workout.sets) && typeof workout.date === "string"
    );
  } catch {
    return [];
  }
}

function saveWorkouts() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(workouts));
  } catch {
    message.textContent = "No se pudo guardar en este navegador.";
  }
}

function renderWorkouts() {
  historyList.replaceChildren();
  document.querySelector("#stat-records").textContent = String(workouts.length);
  document.querySelector("#stat-exercises").textContent = String(new Set(workouts.map(({ exercise }) => exercise.toLowerCase())).size);
  document.querySelector("#stat-max").textContent = workouts.length
    ? new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 }).format(Math.max(...workouts.map(({ weight }) => weight)))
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

  const sortedWorkouts = [...workouts].sort((first, second) => second.date.localeCompare(first.date));
  sortedWorkouts.forEach((workout) => historyList.append(createWorkoutEntry(workout)));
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
  description.textContent = `${workout.sets} series · ${workout.reps} repeticiones · ${formatDate(workout.date)}`;
  details.append(name, description);

  const weight = document.createElement("strong");
  weight.className = "entry-weight";
  weight.textContent = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 }).format(workout.weight);
  const unit = document.createElement("small");
  unit.textContent = " kg";
  weight.append(unit);

  const deleteButton = document.createElement("button");
  deleteButton.className = "delete-button";
  deleteButton.type = "button";
  deleteButton.dataset.deleteId = workout.id;
  deleteButton.setAttribute("aria-label", `Eliminar registro de ${workout.exercise}`);
  deleteButton.title = "Eliminar registro";
  deleteButton.textContent = "×";

  entry.append(details, weight, deleteButton);
  return entry;
}

function formatDate(date) {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric" })
    .format(new Date(year, month - 1, day));
}