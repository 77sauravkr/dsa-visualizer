# Hosted runner for the DSA Visualizer: compiles and runs C++ / Java for the web page.
FROM node:22-bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends clang libstdc++-12-dev openjdk-17-jdk-headless python3 \
 && rm -rf /var/lib/apt/lists/*
RUN useradd -m -u 10001 runner
WORKDIR /app
COPY helper ./helper
ENV DSA_PUBLIC=1 DSA_CACHE=/app/cache NODE_ENV=production
RUN mkdir -p /app/cache && chown runner /app/cache
USER runner
RUN node helper/warmup.js
EXPOSE 10000
ENV PORT=10000
CMD ["node", "helper/server.js"]
