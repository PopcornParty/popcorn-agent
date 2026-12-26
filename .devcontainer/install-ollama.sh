#!/usr/bin/env bash
set -euo pipefail

if command -v ollama >/dev/null 2>&1; then
  echo "Ollama is already installed."
  exit 0
fi

echo "Installing the official Ollama Linux runtime for this Codespace..."
curl -fsSL https://ollama.com/install.sh -o /tmp/popcorn-ollama-install.sh
bash /tmp/popcorn-ollama-install.sh
rm -f /tmp/popcorn-ollama-install.sh
command -v ollama >/dev/null 2>&1 || { echo "Ollama installation did not create the ollama command."; exit 1; }
echo "Ollama installed. The AI model will be downloaded from Popcorn Agent settings."
