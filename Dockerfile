FROM node:22-bookworm-slim

# Prisma needs openssl, which the slim image does not include
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Package files first, so the slow install is cached until they change
COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# The app refuses to build without these three values, so the build gets
# throwaway ones. They are not saved in the image.
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" \
    JWT_SECRET="build-only-placeholder-secret-not-used-anywhere" \
    RESEND_API_KEY="re_build_placeholder" \
    npm run build

ENV NODE_ENV=production
EXPOSE 3000
CMD ["npm", "start"]
