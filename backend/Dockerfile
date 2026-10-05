# ------------ STAGE 1: BUILD ------------ 
# Use official Eclipse Temurin base image with Java 21 and JDK (JDK is for building and developing Java apps)
FROM eclipse-temurin:21-jdk AS build

WORKDIR /app

COPY gradlew .
COPY gradle gradle
COPY build.gradle .
COPY settings.gradle .
COPY src ./src

# Fix for Windows users
RUN apt-get update && apt-get install -y dos2unix \
   && dos2unix gradlew \
   && chmod +x gradlew

RUN ./gradlew bootJar --no-daemon

# ---------- STAGE 2: RUN ----------
# JRE is for running Java applications
FROM eclipse-temurin:21-jre

WORKDIR /app

# Fix for Windows users
RUN apt-get update && apt-get install -y dos2unix

COPY --from=build /app/build/libs/*.jar app.jar

EXPOSE 8080

CMD ["java", "-jar", "app.jar"]