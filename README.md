# FitRutine

Portafolis personal de Pol Escobar Juarez i aplicació per registrar
els pesos que aixeco al gimnàs.

## Tecnologies
- HTML
- CSS
- JavaScript
- Supabase (autenticació i base de dades)
- Python
- SQLite

## Desenvolupament local

Executa el servidor web des de la carpeta del projecte:

```powershell
& "$env:LocalAppData\Programs\Python\Python312\python.exe" server.py
```

Després obre: http://127.0.0.1:5500/dia-1.html

L'inici de sessió i els entrenaments (incloses les sèries) s'emmagatzemen a Supabase. La configuració del client es troba a `js/supabase-config.js` i les taules utilitzen Row Level Security.

El servidor Python encara inicialitza `fitrutine.db` i manté endpoints SQLite antics, però el flux actual d'entrenaments i les funcions **Exportar** i **Importar** utilitzen Supabase directament des del navegador.

`fitrutine.db` i `__pycache__/` estan exclosos del repositori perquè contenen dades locals i fitxers generats.

## Publicació a GitHub Pages

GitHub Pages serveix HTML, CSS i JavaScript, però no executa `server.py`. La web publicada continua utilitzant Supabase per a l'autenticació, les dades dels entrenaments i les funcions d'exportació i importació.

## Web publicada
https://pescobar-bit.github.io/fitrutine/

## Autor
Pol Escobar Juarez