import json
import sqlite3
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

# Rutas absolutas permiten servir los archivos estén donde estén abiertos.
ROOT = Path(__file__).resolve().parent
DB_PATH = ROOT / "fitrutine.db"


# Abre la base SQLite y devuelve las filas accesibles por nombre de columna.
def db_connection():
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


# Crea la tabla antigua si no existe y mantiene compatibilidad con el servidor local.
def init_db():
    with db_connection() as connection:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS workouts (
                id TEXT PRIMARY KEY,
                day TEXT NOT NULL,
                exercise TEXT NOT NULL,
                sets INTEGER NOT NULL,
                date TEXT NOT NULL,
                series TEXT NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
        """)


# Servidor HTTP que también conserva los endpoints antiguos de SQLite.
class FitRutineHandler(SimpleHTTPRequestHandler):
    # Configura el directorio desde el que se sirven los archivos de la web.
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    # Convierte datos Python a JSON y añade las cabeceras HTTP necesarias.
    def send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    # Responde archivos estáticos y endpoints antiguos de lectura/exportación.
    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/api/workouts":
            with db_connection() as connection:
                rows = connection.execute(
                    "SELECT * FROM workouts ORDER BY date DESC, created_at DESC"
                ).fetchall()
            payload = []
            for row in rows:
                payload.append({
                    "id": row["id"],
                    "day": row["day"],
                    "exercise": row["exercise"],
                    "sets": row["sets"],
                    "date": row["date"],
                    "series": json.loads(row["series"]),
                })
            self.send_json(200, payload)
            return

        if path == "/api/export":
            with db_connection() as connection:
                rows = connection.execute("SELECT * FROM workouts ORDER BY date, created_at").fetchall()
            payload = []
            for row in rows:
                payload.append({
                    "id": row["id"],
                    "day": row["day"],
                    "exercise": row["exercise"],
                    "sets": row["sets"],
                    "date": row["date"],
                    "series": json.loads(row["series"]),
                    "created_at": row["created_at"],
                })
            body = json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Disposition", 'attachment; filename="fitrutine-backup.json"')
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        super().do_GET()

    # Guarda uno o varios entrenamientos enviados en formato JSON.
    def do_POST(self):
        path = urlparse(self.path).path
        if path not in ("/api/workouts", "/api/workouts/bulk"):
            self.send_json(404, {"error": "Ruta no encontrada"})
            return

        length = int(self.headers.get("Content-Length", "0"))
        try:
            payload = json.loads(self.rfile.read(length).decode("utf-8") or "[]")
        except json.JSONDecodeError:
            self.send_json(400, {"error": "JSON inválido"})
            return

        workouts = payload if isinstance(payload, list) else [payload]
        with db_connection() as connection:
            for workout in workouts:
                connection.execute("""
                    INSERT OR REPLACE INTO workouts (id, day, exercise, sets, date, series)
                    VALUES (?, ?, ?, ?, ?, ?)
                """, (
                    str(workout["id"]),
                    str(workout["day"]),
                    str(workout["exercise"]).strip(),
                    int(workout["sets"]),
                    str(workout["date"]),
                    json.dumps(workout["series"], ensure_ascii=False),
                ))
        self.send_json(201, {"saved": len(workouts)})

    # Elimina de la base local el entrenamiento indicado en la ruta.
    def do_DELETE(self):
        path = urlparse(self.path).path
        if not path.startswith("/api/workouts/"):
            self.send_json(404, {"error": "Ruta no encontrada"})
            return

        workout_id = path.rsplit("/", 1)[-1]
        with db_connection() as connection:
            connection.execute("DELETE FROM workouts WHERE id = ?", (workout_id,))
        self.send_json(200, {"deleted": workout_id})


# Prepara la base antigua e inicia el servidor local al ejecutar este archivo.
if __name__ == "__main__":
    init_db()
    server = ThreadingHTTPServer(("127.0.0.1", 5500), FitRutineHandler)
    print("FitRutine disponible en http://127.0.0.1:5500/dia-1.html")
    server.serve_forever()
