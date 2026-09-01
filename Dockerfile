# Use official Node.js 20 Debian slim image
FROM node:20-bookworm-slim

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install npm dependencies
RUN npm ci

# Install Playwright browser (Chromium) and its system OS dependencies
RUN npx playwright install --with-deps chromium

# Copy application source files
COPY . .

# Build Next.js application
ENV NODE_ENV=production
RUN npm run build

# Cloud Run injects the PORT environment variable (default 8080)
ENV PORT=8080
ENV HOSTNAME="0.0.0.0"
EXPOSE 8080

# Start the Next.js production server
CMD ["npm", "start"]

