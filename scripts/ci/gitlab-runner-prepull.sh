#!/usr/bin/env bash
# GitLab Runner 预拉 CI 镜像（在 Runner 宿主机执行一次）。
# 解决 docker.io mirror 403：统一用 MCR Playwright，与 .gitlab-ci.yml#AIKO_CI_IMAGE 对齐。
set -euo pipefail

IMAGE="${AIKO_CI_IMAGE:-mcr.microsoft.com/playwright:v1.60.0-jammy}"

echo "[prepull] docker pull ${IMAGE}"
docker pull "${IMAGE}"

echo "[prepull] OK — Runner 本地已有镜像，CI 将使用 pull_policy: if-not-present"
