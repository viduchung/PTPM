# ====================================================================
# DOCKERFILE MULTI-STAGE: PITCHOS FRONTEND (Next.js 16, cong 3000)
#
# Dung node:20-slim (Debian/glibc): Next 16 + Tailwind/lightningcss native
# tuong thich glibc tot hon, tranh loi musl (alpine) luc build. Build va
# runtime PHAI cung libc vi .next/standalone da trace native binary theo
# libc luc build.
# ====================================================================

# -------------------- GIAI DOAN 1: BUILD --------------------
FROM node:20-slim AS build
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

# --------------------------------------------------------------------
# URL CUA 3 SERVICE BACKEND
#
# QUAN TRONG: Frontend goi API truc tiep tu TRINH DUYET cua nguoi dung
# (khong co server proxy), nen 3 URL duoi day phai la dia chi CONG KHAI ma
# may cua nguoi dung truy cap duoc. TUYET DOI khong dung ten service trong
# mang Docker (vd http://pitchos-auth-service:8081) vi trinh duyet nam
# ngoai mang do.
#
# Next.js NHUNG (inline) bien NEXT_PUBLIC_* vao bundle ngay LUC BUILD, chu
# khong doc luc chay. Vi vay doi domain la PHAI BUILD LAI image:
#   docker compose build pitchos-frontend
# Gia tri mac dinh duoi day chi dung cho chay cuc bo tren may dev.
# --------------------------------------------------------------------
ARG NEXT_PUBLIC_AUTH_API_URL=http://localhost:8081/api/v1
ARG NEXT_PUBLIC_PITCH_API_URL=http://localhost:8082/api/v1
ARG NEXT_PUBLIC_BOOKING_API_URL=http://localhost:8083/api/v1

ENV NEXT_PUBLIC_AUTH_API_URL=$NEXT_PUBLIC_AUTH_API_URL
ENV NEXT_PUBLIC_PITCH_API_URL=$NEXT_PUBLIC_PITCH_API_URL
ENV NEXT_PUBLIC_BOOKING_API_URL=$NEXT_PUBLIC_BOOKING_API_URL
ENV NEXT_TELEMETRY_DISABLED=1

RUN npm run build

# -------------------- GIAI DOAN 2: RUNTIME --------------------
FROM node:20-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
# Bind 0.0.0.0 de container nhan duoc ket noi tu ngoai (mac dinh cua
# standalone server co the chi bind localhost trong container).
ENV HOSTNAME=0.0.0.0

# output: "standalone" trong next.config.ts gom san node_modules can thiet.
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public

# Chay bang user khong phai root (image node co san user "node").
USER node

EXPOSE 3000

CMD ["node", "server.js"]
