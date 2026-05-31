FROM node:20-alpine

WORKDIR /app

# Copy package files and install dependencies
COPY package*.json ./
RUN npm install

COPY . .

EXPOSE 3000

# Run Next.js in development mode with hot-reloading
CMD ["npm", "run", "dev"]