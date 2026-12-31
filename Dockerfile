FROM node:22-bookworm-slim AS ui
WORKDIR /work/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM eclipse-temurin:21-jdk-jammy AS build
WORKDIR /work/backend
COPY backend/.mvn .mvn
COPY backend/mvnw backend/pom.xml ./
COPY backend/src/main src/main
COPY --from=ui /work/frontend/dist ../frontend/dist
RUN sed -i 's/\r$//' mvnw && sh mvnw -B -ntp -Pportfolio -DskipTests package

FROM eclipse-temurin:21-jre-jammy
WORKDIR /app
COPY --from=build /work/backend/target/talab-ai-*.jar app.jar
USER 10001:10001
ENV SPRING_PROFILES_ACTIVE=prod PORT=8080
EXPOSE 8080
ENTRYPOINT ["java","-Xms64m","-Xmx240m","-XX:+UseSerialGC","-XX:TieredStopAtLevel=1","-XX:MaxDirectMemorySize=32m","-XX:+ExitOnOutOfMemoryError","-jar","app.jar"]
