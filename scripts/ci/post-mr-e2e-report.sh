#!/usr/bin/env bash
# Post PD E2E summary + inline screenshots to GitLab Merge Request (MR) comment.
# Runs in after_script so it executes even when tests fail.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DEMO="$ROOT/examples/payment-demo"
ART="$DEMO/artifacts"
SCREENSHOTS="$ART/screenshots"
MARKER="<!-- aiko-e2e-report:v1 -->"

if [[ -z "${CI:-}" || -z "${GITLAB_CI:-}" ]]; then
  echo "[mr-e2e-report] skip: not GitLab CI"
  exit 0
fi

if [[ -z "${CI_MERGE_REQUEST_IID:-}" ]]; then
  echo "[mr-e2e-report] skip: not a merge request pipeline"
  exit 0
fi

if [[ ! -d "$SCREENSHOTS" ]]; then
  echo "[mr-e2e-report] skip: no screenshots dir"
  exit 0
fi

API="${CI_API_V4_URL}/projects/${CI_PROJECT_ID}"
AUTH_HEADER=()
if [[ -n "${AIKO_GITLAB_TOKEN:-}" ]]; then
  # Project CI variable: use Personal Access Token (PRIVATE-TOKEN) or OAuth (Bearer).
  if [[ "${AIKO_GITLAB_TOKEN}" == glpat-* ]]; then
    AUTH_HEADER=(--header "PRIVATE-TOKEN: ${AIKO_GITLAB_TOKEN}")
  else
    AUTH_HEADER=(--header "Authorization: Bearer ${AIKO_GITLAB_TOKEN}")
  fi
else
  AUTH_HEADER=(--header "JOB-TOKEN: ${CI_JOB_TOKEN}")
fi

upload_image_markdown() {
  local file="$1"
  local resp http_code body
  resp="$(curl -sS -w $'\n%{http_code}' "${AUTH_HEADER[@]}" --form "file=@${file}" "${API}/uploads")"
  http_code="${resp##*$'\n'}"
  body="${resp%$'\n'*}"
  python3 - <<'PY' "$body" "$http_code" "$file"
import json, sys
body, code, path = sys.argv[1], sys.argv[2], sys.argv[3]
try:
    data = json.loads(body)
except json.JSONDecodeError:
    print(f"[mr-e2e-report] upload failed ({code}) non-JSON for {path}: {body[:200]}", file=sys.stderr)
    raise SystemExit(1)
# GitLab MR 评论必须用 upload API 返回的相对路径 markdown，绝对 URL 会裂图
if "markdown" in data:
    print(data["markdown"])
elif "url" in data:
    print(f"![{path.split('/')[-1]}]({data['url']})")
else:
    print(f"[mr-e2e-report] upload failed ({code}) for {path}: {data}", file=sys.stderr)
    raise SystemExit(1)
PY
}

parse_junit_summary() {
  local file="$1"
  python3 - <<'PY' "$file"
import sys, xml.etree.ElementTree as ET
path = sys.argv[1]
try:
    root = ET.parse(path).getroot()
except FileNotFoundError:
    print("n/a")
    raise SystemExit(0)
if root.tag == "testsuites":
    suites = root.findall("testsuite")
elif root.tag == "testsuite":
    suites = [root]
else:
    suites = []
tests = failures = errors = 0
for s in suites:
    tests += int(s.attrib.get("tests", 0))
    failures += int(s.attrib.get("failures", 0))
    errors += int(s.attrib.get("errors", 0))
passed = tests - failures - errors
print(f"{passed}/{tests} passed")
PY
}

PYTEST_SUMMARY="$(parse_junit_summary "$ART/pytest-junit.xml" 2>/dev/null || echo "n/a")"
PW_SUMMARY="$(parse_junit_summary "$ART/playwright-junit.xml" 2>/dev/null || echo "n/a")"

PIPELINE_URL="${CI_PIPELINE_URL:-${CI_SERVER_URL}/${CI_PROJECT_PATH}/-/pipelines/${CI_PIPELINE_ID}}"
JOB_URL="${CI_SERVER_URL}/${CI_PROJECT_PATH}/-/jobs/${CI_JOB_ID}"

BODY="${MARKER}
## PD 验收 E2E 报告

| 项 | 值 |
| :--- | :--- |
| Pipeline | [#${CI_PIPELINE_ID}](${PIPELINE_URL}) |
| Job | [#${CI_JOB_ID}](${JOB_URL}) |
| API E2E (pytest) | ${PYTEST_SUMMARY} |
| Browser E2E (Playwright) | ${PW_SUMMARY} |
| Job 状态 | ${CI_JOB_STATUS:-unknown} |

### 浏览器验收截图
"

shopt -s nullglob
for png in "$SCREENSHOTS"/*.png; do
  base="$(basename "$png" .png)"
  echo "[mr-e2e-report] upload $base"
  img_md="$(upload_image_markdown "$png")"
  BODY="${BODY}
**${base}**

${img_md}
"
done

BODY="${BODY}

> 完整日志与 HTML 报告见 Job **Artifacts**（examples/payment-demo/artifacts/）。
"

echo "[mr-e2e-report] posting MR !${CI_MERGE_REQUEST_IID} note"
NOTE_RESP="$(curl -sS -w $'\n%{http_code}' "${AUTH_HEADER[@]}" \
  --data-urlencode "body=${BODY}" \
  "${API}/merge_requests/${CI_MERGE_REQUEST_IID}/notes")"
NOTE_CODE="${NOTE_RESP##*$'\n'}"
NOTE_BODY="${NOTE_RESP%$'\n'*}"
if [[ "$NOTE_CODE" != "201" ]]; then
  echo "[mr-e2e-report] post note failed (${NOTE_CODE}): ${NOTE_BODY}" >&2
  exit 1
fi

echo "[mr-e2e-report] done"
