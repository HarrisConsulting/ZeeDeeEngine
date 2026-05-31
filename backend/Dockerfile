FROM node:20-alpine

WORKDIR /app

# Copy package files and install dependencies
COPY package*.json ./
RUN npm install

# Copy the rest of the backend source code
COPY . .

EXPOSE 5000

# Start the Node server
CMD ["node", "server.js"]