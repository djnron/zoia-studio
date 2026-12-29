#!/bin/bash
cd "$(dirname "$0")" || exit 1
if [ -z "$GEMINI_API_KEY" ]; then
 read -rs -p 'Optional Gemini key (hidden). Return for Ollama only: ' GEMINI_API_KEY
 echo
 export GEMINI_API_KEY
fi
exec python3 server.py
