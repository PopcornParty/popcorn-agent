#!/usr/bin/env bash
set -euo pipefail

if ! curl -fsS --max-time 2 http://127.0.0.1:11434/api/tags >/dev/null 2>&1; then
  echo "Starting Ollama in the Codespace..."
  nohup ollama serve >/tmp/popcorn-ollama.log 2>&1 < /dev/null &
fi

ready=0
for attempt in $(seq 1 45); do
  if curl -fsS --max-time 2 http://127.0.0.1:11434/api/tags >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 1
done

if [ "$ready" -ne 1 ]; then
  echo "Ollama did not start. Recent log output:"
  tail -n 60 /tmp/popcorn-ollama.log 2>/dev/null || true
  exit 1
fi

if ! curl -fsS --max-time 2 http://127.0.0.1:8787/api/health >/dev/null 2>&1; then
  echo "Starting Popcorn Agent web app..."
  nohup npm run dev >/tmp/popcorn-agent.log 2>&1 < /dev/null &
fi

echo "Popcorn Agent and Ollama are running in this Codespace."
