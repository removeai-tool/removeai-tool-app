# Remove Ai API server (CPU). Build from the server/ folder:  docker build -t removeai-api ./server
FROM node:22-slim

WORKDIR /app
ENV NODE_ENV=production

# Dependencies first (cached between builds)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# App code
COPY src ./src
COPY scripts ./scripts

# Download both AI models into the image (~1.15 GB) so the container starts ready
RUN node scripts/download-model.js birefnet-general && node scripts/download-model.js isnet

EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=5s --start-period=120s CMD node -e "fetch('http://localhost:'+(process.env.PORT||5000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/index.js"]
