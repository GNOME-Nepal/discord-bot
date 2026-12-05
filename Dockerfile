# GNOME Nepal Discord Bot Dockerfile
# Settings come from environment variables set on the host (CapRover app
# env vars). No .env file is copied into the image (see .dockerignore).

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production

# Run as the unprivileged node user; it owns /app so the bot can write
# runtime files such as restart-info.json.
RUN chown node:node /app
USER node

COPY --chown=node:node package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --chown=node:node . .

# JSON data (cases, suggestions, tickets, GitHub links, feed state).
# Mount a persistent volume here, e.g. a CapRover persistent directory.
RUN mkdir -p /app/data
ENV DATA_DIR=/app/data

CMD ["node", "index.js"]
