# Dinners site: Rust binary + static public/ (compiled JS is committed, so no Node here).
FROM rust:1.96-slim-bookworm AS build
# cmake: aws-lc-sys (rustls crypto) falls back to it on some targets.
RUN apt-get update && apt-get install -y --no-install-recommends cmake && rm -rf /var/lib/apt/lists/*
WORKDIR /src
# Build dependencies against stub sources first so code edits don't recompile the world.
COPY Cargo.toml Cargo.lock ./
RUN mkdir src && echo 'fn main() {}' > src/main.rs && touch src/lib.rs \
 && cargo build --release --locked && rm -rf src
COPY src ./src
RUN touch src/main.rs src/lib.rs && cargo build --release --locked

FROM debian:bookworm-slim
# ca-certificates: outbound HTTPS (Anthropic). tzdata: the SQL uses 'localtime'.
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates tzdata \
 && rm -rf /var/lib/apt/lists/* \
 && useradd --system --uid 1001 --home-dir /app app \
 && mkdir -p /app/data && chown app:app /app/data
WORKDIR /app
COPY --from=build /src/target/release/tors-bored /app/dinners
COPY public /app/public
# DB_FILE keeps the name the live box volume already uses.
ENV HOST=0.0.0.0 PORT=3000 PUBLIC_DIR=/app/public DB_FILE=/app/data/tors-bored.db TZ=America/New_York COOKIE_SECURE=1
USER app
EXPOSE 3000
CMD ["/app/dinners"]
