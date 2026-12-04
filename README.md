# Ciber-Pirata — versión de PRUEBA (sin servidor)

Juego completo para probar en un hosting estático (GitHub Pages) o abriendo `index.html` desde un servidor local.
El servidor de Pirata Coin está SIMULADO en el navegador (`static/game-demo.js`): el dinero es de mentira,
cae una lluvia de 10 cofres cada ~40 s, y todo se guarda en localStorage de ese navegador.

Probar en local:  `python -m http.server 8000`  y abrir http://localhost:8000
(no abrir con doble clic: los navegadores bloquean las imágenes/audio desde file://).

Controles: WASD/flechas o clic · Espacio disparar · E abrir cofres · Shift a toda vela · B quemar moneda · 📊 estadísticas · 🎵 música.
Para la versión real (con cuentas y dinero) se usa el proyecto completo Pirata Coin.
