# base image with node
FROM node:18-alpine

# set working directory
WORKDIR /app

# copy package files
COPY package.json package-lock.json* ./

# install dependencies
RUN npm ci

# copy rest of the sources
COPY . .

# EXPOSE port
ARG APP_PORT=3000
ENV APP_PORT=${APP_PORT}
EXPOSE ${APP_PORT}

# default command - run dev server
CMD ["npm", "run", "dev"]
