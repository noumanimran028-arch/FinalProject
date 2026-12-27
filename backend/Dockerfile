FROM ubuntu:24.04

RUN apt-get update && apt-get install -y \
    g++ libsqlite3-dev nlohmann-json3-dev make ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY . .

RUN g++ -std=c++17 -I. server.cpp -lsqlite3 -pthread -o server

EXPOSE 8080
CMD ["./server"]
