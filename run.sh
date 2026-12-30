#!/bin/bash

set -e
cd "$(dirname "$0")"

set -a
source .env
set +a

source ./bin/activate

docker-compose down
docker-compose up -d

npm install
npm run deploy

echo "Application deployed!"

API_URL=$(npm run --silent url | sed -n '1s/^[A-Z]* \(https\{0,1\}:\/\/[^/]*\).*/\1/p')

if [ -z "$API_URL" ]; then
    echo "Failed to retrieve API URL"
    exit 1
fi

echo "window.APP_CONFIG = { API_URL: \"$API_URL\" };" > ./web/config.js

echo "Generated web/config.js: $API_URL"

python -m http.server 8000 &
SERVER_PID=$!

trap 'kill "$SERVER_PID" 2>/dev/null || true' EXIT

wait "$SERVER_PID"
