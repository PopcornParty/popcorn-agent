#!/usr/bin/env bash
set -euo pipefail

# Start optional AI runtime without holding the website hostage.
if command -v ollama >/dev/null 2>&1; then
  if ! curl -fsS --max-time 2 http://127.0.0.1:11434/api/tags >/dev/null 2>&1; then
    echo "Starting Ollama in the Codespace..."
    nohup ollama serve >/tmp/popcorn-ollama.log 2>&1 < /dev/null &
  fi
else
  echo "Ollama is not installed yet; the website will still start."
fi

# Start the API engine and Vite independently. A failed Ollama startup must
# never prevent the phone UI from loading.
if ! curl -fsS --max-time 2 http://127.0.0.1:8787/api/health >/dev/null 2>&1; then
  echo "Starting Popcorn Agent API engine..."
  nohup npm run engine >/tmp/popcorn-agent-engine.log 2>&1 < /dev/null &
fi

if ! curl -fsS --max-time 2 http://127.0.0.1:5173/ >/dev/null 2>&1; then
  echo "Starting Popcorn Agent phone website..."
  nohup npm run vite >/tmp/popcorn-agent-vite.log 2>&1 < /dev/null &
fi

# Give the web server a short chance to become ready and show useful logs if
# startup failed, rather than silently leaving a blank forwarded port.
ready=0
for attempt in $(seq 1 30); do
  if curl -fsS --max-time 2 http://127.0.0.1:5173/ >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 1
done

if [ "$ready" -ne 1 ]; then
  echo "Popcorn Agent website did not become ready. Recent Vite output:"
  tail -n 60 /tmp/popcorn-agent-vite.log 2>/dev/null || true
  echo "Recent API engine output:"
  tail -n 40 /tmp/popcorn-agent-engine.log 2>/dev/null || true
  exit 1
fi

if curl -fsS --max-time 2 http://127.0.0.1:8787/api/health >/dev/null 2>&1; then
  echo "Popcorn Agent website and API engine are running."
else
  echo "Popcorn Agent website is running. The API engine is still starting or unavailable."
fi
