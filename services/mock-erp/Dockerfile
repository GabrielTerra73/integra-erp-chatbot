# Build a partir da raiz do repositório: docker compose build mock-erp
FROM node:22-alpine
WORKDIR /app
COPY . .
RUN npm ci --omit=dev --workspace=@integra/mock-erp --include-workspace-root=false
USER node
EXPOSE 8081
HEALTHCHECK --interval=10s --timeout=3s --retries=5 \
  CMD wget -qO- http://localhost:8081/health || exit 1
CMD ["node", "services/mock-erp/src/server.js"]
