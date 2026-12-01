# tors-bored dinners: one Rust binary + static files.
# Built on the fieldhouse box as the `dinners` compose service.
# Compiled JS in public/js is committed, so no Node stage is needed.

# Cargo.lock needs rustc >= 1.95 (parking_lot 0.13), so track latest stable.
FROM rust:1-bookworm AS builder
WORKDIR /src
# Cache dependency builds: compile a stub first, then the real sources.
COPY Cargo.toml Cargo.lock ./
RUN mkdir src && echo 'fn main() {}' > src/main.rs && touch src/lib.rs \
    && cargo build --release --locked && rm -rf src
COPY src ./src
RUN touch src/main.rs src/lib.rs && cargo build --release --locked

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --uid 1001 --create-home app \
    && mkdir -p /app/data && chown 1001:1001 /app/data
WORKDIR /app
COPY --from=builder /src/target/release/tors-bored /app/tors-bored
COPY public /app/public
USER 1001
# HOST must be 0.0.0.0 so Caddy can reach it from another container.
ENV HOST=0.0.0.0 PORT=3000 DB_FILE=/app/data/tors-bored.db PUBLIC_DIR=/app/public COOKIE_SECURE=1
EXPOSE 3000
CMD ["/app/tors-bored"]
