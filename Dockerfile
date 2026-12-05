# GNOME Nepal Discord Bot Dockerfile
# The deploy workflow writes config.json and Event/event.json into the build
# context before building, so they are copied into the image with the code.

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

CMD ["node", "index.js"]
