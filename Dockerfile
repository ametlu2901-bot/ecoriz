# Ecoriz en Railway: un solo servicio que sirve la API (Express) y la página (React compilada).
# En local no se usa: ahí siguen Vite + node src/server.js (ver iniciar-ecoriz.ps1).

# 1) Compilar la página
FROM node:20-slim AS pagina
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# Muestra el «Acceso rápido de prueba» con las cuentas de demostración (proyecto académico).
# Para ocultarlo en la web, quitar esta línea y volver a desplegar.
ENV VITE_MODO_DEMO=1
RUN npx vite build --config vite.config.js

# 2) API + página compilada
FROM node:20-slim
ENV NODE_ENV=production
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev
COPY backend/ ./
COPY --from=pagina /app/frontend/dist /app/frontend/dist
ENV FRONTEND_DIST=/app/frontend/dist
CMD ["node", "scripts/arranque.js"]
