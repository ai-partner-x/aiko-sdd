#!/usr/bin/env bash
# Tag 推送后：把 CD 产物挂到 GitLab Release（与 aiko-release-cd job 配合）。
# 在 aiko-release-cd after_script 调用；失败不阻断 job（release 可后补）。
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
RELEASE_DIR="$ROOT/dist/release"
TAG="${CI_COMMIT_TAG:-}"

if [[ -z "${CI:-}" || -z "${GITLAB_CI:-}" ]]; then
  echo "[gitlab-release] skip: not GitLab CI"
  exit 0
fi

if [[ -z "$TAG" ]]; then
  echo "[gitlab-release] skip: not a tag pipeline"
  exit 0
fi

if [[ ! "$TAG" =~ ^v ]]; then
  echo "[gitlab-release] skip: tag must match ^v (got ${TAG})"
  exit 0
fi

API="${CI_API_V4_URL}/projects/${CI_PROJECT_ID}"
AUTH_HEADER=()
if [[ -n "${AIKO_GITLAB_TOKEN:-}" ]]; then
  if [[ "${AIKO_GITLAB_TOKEN}" == glpat-* ]]; then
    AUTH_HEADER=(--header "PRIVATE-TOKEN: ${AIKO_GITLAB_TOKEN}")
  else
    AUTH_HEADER=(--header "Authorization: Bearer ${AIKO_GITLAB_TOKEN}")
  fi
else
  AUTH_HEADER=(--header "JOB-TOKEN: ${CI_JOB_TOKEN}")
fi

shopt -s nullglob
TGZ_FILES=("$RELEASE_DIR"/*.tgz)
if [[ ${#TGZ_FILES[@]} -eq 0 ]]; then
  echo "[gitlab-release] skip: no dist/release/*.tgz"
  exit 0
fi

PIPELINE_URL="${CI_PROJECT_URL}/-/pipelines/${CI_PIPELINE_ID}"
JOB_URL="${CI_PROJECT_URL}/-/jobs/${CI_JOB_ID}"
PAGES_URL="${CI_PAGES_URL:-${CI_PROJECT_URL}/-/pages}"

DESCRIPTION="Automated CD for \`${TAG}\`.

- Pipeline: ${PIPELINE_URL}
- Job: ${JOB_URL}
- Pages: ${PAGES_URL}
"

upload_asset_link() {
  local file="$1"
  local base name resp http_code body url
  base="$(basename "$file")"
  resp="$(curl -sS -w $'\n%{http_code}' "${AUTH_HEADER[@]}" --form "file=@${file}" "${API}/uploads")"
  http_code="${resp##*$'\n'}"
  body="${resp%$'\n'*}"
  if [[ "$http_code" != "201" && "$http_code" != "200" ]]; then
    echo "[gitlab-release] upload failed ${base}: HTTP ${http_code}" >&2
    echo "$body" >&2
    return 1
  fi
  url="$(python3 - <<'PY' "$body"
import json, sys
print(json.loads(sys.argv[1]).get("url", ""))
PY
)"
  if [[ -z "$url" ]]; then
    echo "[gitlab-release] upload missing url for ${base}" >&2
    return 1
  fi
  # GitLab uploads API returns path-only url; release asset needs absolute URL.
  if [[ "$url" != http* ]]; then
    local origin="${CI_SERVER_URL:-}"
    url="${origin}${url}"
  fi
  printf '%s|%s' "$base" "$url"
}

# shellcheck disable=SC2207
LINKS=()
for f in "${TGZ_FILES[@]}"; do
  LINKS+=("$(upload_asset_link "$f")")
done

python3 - "$TAG" "$DESCRIPTION" "${LINKS[@]}" > /tmp/aiko-gitlab-release-payload.json <<'PY'
import json, sys

tag = sys.argv[1]
description = sys.argv[2]
links_raw = sys.argv[3:]
links = []
for entry in links_raw:
    name, url = entry.split("|", 1)
    links.append({"name": name, "url": url, "link_type": "other"})

payload = {
    "name": f"Release {tag}",
    "tag_name": tag,
    "description": description,
    "assets": {"links": links},
}
print(json.dumps(payload, ensure_ascii=False))
PY

http_code="$(curl -sS -o /tmp/aiko-gitlab-release.json -w '%{http_code}' \
  "${AUTH_HEADER[@]}" \
  --header "Content-Type: application/json" \
  --request POST \
  --data @/tmp/aiko-gitlab-release-payload.json \
  "${API}/releases")"

if [[ "$http_code" == "409" ]]; then
  echo "[gitlab-release] release ${TAG} exists — updating metadata"
  python3 - "$TAG" "$DESCRIPTION" > /tmp/aiko-gitlab-release-update.json <<'PY'
import json, sys
payload = {"name": f"Release {sys.argv[1]}", "description": sys.argv[2]}
print(json.dumps(payload, ensure_ascii=False))
PY
  http_code="$(curl -sS -o /tmp/aiko-gitlab-release.json -w '%{http_code}' \
    "${AUTH_HEADER[@]}" \
    --header "Content-Type: application/json" \
    --request PUT \
    --data @/tmp/aiko-gitlab-release-update.json \
    "${API}/releases/${TAG}")"
fi

if [[ "$http_code" != "201" && "$http_code" != "200" ]]; then
  echo "[gitlab-release] release API failed: HTTP ${http_code}" >&2
  cat /tmp/aiko-gitlab-release.json >&2 || true
  exit 0
fi

python3 - <<'PY'
import json
with open("/tmp/aiko-gitlab-release.json") as f:
    data = json.load(f)
print("[gitlab-release] OK:", data.get("tag_name", data))
PY
