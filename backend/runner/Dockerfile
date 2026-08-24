# Sandbox image: contains g++, gdb and pygdbmi. No network is granted at run time.
FROM debian:bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
      g++ gdb python3 python3-pip ca-certificates \
    && pip3 install --break-system-packages pygdbmi==0.11.0.0 \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

# Unprivileged user that compiles and executes submissions.
RUN useradd -m -u 1000 -s /usr/sbin/nologin runner
RUN mkdir -p /work && chown runner:runner /work

COPY trace_runner.py /opt/trace_runner.py
RUN chmod 0444 /opt/trace_runner.py

USER runner
WORKDIR /work
