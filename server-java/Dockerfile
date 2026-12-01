# syntax=docker/dockerfile:1
# Backend Java. O HTTP fica em 8080 (/healthz) e o Socket.IO em 9092.
FROM eclipse-temurin:21-jdk AS build
WORKDIR /src
COPY .mvn .mvn
COPY mvnw pom.xml ./
COPY src src
RUN chmod +x mvnw && ./mvnw -B -DskipTests package

FROM eclipse-temurin:21-jre
RUN apt-get update \
  && apt-get install -y --no-install-recommends curl \
  && rm -rf /var/lib/apt/lists/* \
  && groupadd --system corrida \
  && useradd --system --gid corrida --home-dir /app --shell /usr/sbin/nologin corrida

WORKDIR /app
ARG APP_VERSION=dev
ENV APP_VERSION=${APP_VERSION} \
    PORT=8080 \
    PORT_SOCKET=9092 \
    HOST=0.0.0.0

COPY --from=build --chown=corrida:corrida /src/target/corrida-java.jar /app/app.jar

USER corrida
EXPOSE 8080 9092

HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD curl -fsS "http://127.0.0.1:${PORT}/healthz" || exit 1

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
