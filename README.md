# FitRutine

Portafolis personal de Pol Escobar Juarez i aplicació per registrar
els pesos que aixeco al gimnàs.

## Tecnologies
- HTML
- CSS
- JavaScript
- Python
- SQLite

## Arrencar la base de dades

Executa el servidor des de la carpeta del projecte:

```powershell
& "$env:LocalAppData\Programs\Python\Python312\python.exe" server.py
```

Després obre: http://127.0.0.1:5500/dia-1.html

Els entrenaments es guarden a `fitrutine.db`. El botó **Exportar** descarrega una còpia JSON.

`fitrutine.db` i `__pycache__/` estan exclosos del repositori perquè contenen dades locals i fitxers generats.

## Publicació a GitHub Pages

GitHub Pages només serveix HTML, CSS i JavaScript. No executa `server.py` ni pot guardar dades a SQLite directament.
En la web publicada, l'aplicació continua funcionant amb `localStorage`. Per utilitzar SQLite, cal executar el projecte localment amb el servidor Python.

## Web publicada
https://pescobar-bit.github.io/fitrutine/

## Autor
Pol Escobar Juarez
