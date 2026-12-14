# RESO – Container für Selbst-Hosting (Variante B in DEPLOYMENT.md).
# Bauen:  docker build \
#           --build-arg NEXT_PUBLIC_SITE_URL=https://reso.example.org \
#           --build-arg NEXT_PUBLIC_SUPABASE_URL=https://<projekt>.supabase.co \
#           --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key> \
#           [--build-arg NEXT_PUBLIC_VAPID_PUBLIC_KEY=<öffentlicher-vapid-key>] \
#           -t reso .
# Starten: docker run --env-file .env.production -p 3000:3000 reso
# Öffentliche Werte (NEXT_PUBLIC_*) werden beim Bauen eingesetzt; Geheimnisse NUR zur Laufzeit
# über --env-file übergeben – nie als Build-Argument (landen sonst im Image).

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_VAPID_PUBLIC_KEY
ENV NEXT_OUTPUT=standalone \
    NEXT_TELEMETRY_DISABLED=1 \
    NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_PUBLIC_VAPID_PUBLIC_KEY=$NEXT_PUBLIC_VAPID_PUBLIC_KEY
RUN npm run build

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN addgroup -S app && adduser -S app -G app
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
COPY --from=build --chown=app:app /app/public ./public
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/de || exit 1
CMD ["node", "server.js"]
