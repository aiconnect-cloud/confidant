#!/usr/bin/env bash
# Run with Bash and jq. Keep network, credential storage, and npm out of this test.
set -euo pipefail
scripts="$(cd "$(dirname "$0")/skill/scripts" && pwd)"

curl() {
  [[ "$1 $2 $3" == "-q --noproxy localhost" ]] || return 1
  case "$*" in
    */health) return 0 ;;
    */api/tunnels)
      echo '{"tunnels":[{"config":{"addr":"http://localhost:30001"},"public_url":"https://other.invalid"},{"config":{"addr":"http://localhost:3000"},"public_url":"https://right.invalid"}]}'
      ;;
    *'POST http://localhost:3000/requests '*)
      jq -e '. == {"label":"Example","expiresIn":86400}' <<< "${!#}" >/dev/null || return 1
      echo '{"id":"demo","hash":"example","url":"http://localhost:3000/requests/example"}'
      ;;
    *) return 1 ;;
  esac
}
confidant() {
  if [[ "$1" == --version ]]; then echo 1.6.3; return; fi
  [[ "$*" == "request --poll demo --api-url http://localhost:3000 --service demo --json" ]]
}
npx() { echo "unexpected download" >&2; return 1; }
lsof() { echo 1234; }
export -f curl confidant lsof npx

if message=$("$BASH" "$scripts/request-secret.sh" --label Example --save "$0" --json 2>&1); then
  exit 1
fi
jq -se 'length == 1 and .[0].code == "DESTINATION_EXISTS"' <<< "$message" >/dev/null

for script in request-secret check-server; do
  args=(--json)
  if [[ "$script" == request-secret ]]; then args+=(--label Example); fi
  for port in 0 65536 '3000/path'; do
    if message=$("$BASH" "$scripts/$script.sh" "${args[@]}" --port "$port" 2>&1); then
      exit 1
    fi
    jq -e '.code == "INVALID_PORT"' <<< "$message" >/dev/null
  done
done

status=$("$BASH" "$scripts/check-server.sh" --json --port 3000)
jq -e '.server.status == "running" and .tunnel.url == "https://right.invalid"' <<< "$status" >/dev/null

result=$("$BASH" "$scripts/request-secret.sh" --json --label Example --service demo --port 3000)
jq -e '.localUrl == "http://localhost:3000/requests/example"
  and .publicUrl == "https://right.invalid/requests/example"
  and .saveTo == "~/.config/demo/api_key"
  and (.startedServer == false and .startedTunnel == false)' <<< "$result" >/dev/null
