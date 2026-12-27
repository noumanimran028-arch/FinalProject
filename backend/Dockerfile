FROM ubuntu:24.04

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y \
    g++ libsqlite3-dev nlohmann-json3-dev make ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY . .

RUN g++ -std=c++17 -O2 -I. *.cpp -lsqlite3 -pthread -o server
RUN mkdir -p /app/data

EXPOSE 8080
CMD ["sh", "-c", "echo 'Starting NexoraLMS server...'; exec ./server"]
