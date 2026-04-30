#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Build Linux x86_64 release artifacts for onekey-files-rs.

Usage:
  ./scripts/build-linux-x86_64.sh [--dry-run]

Options:
  --dry-run, -n   Print commands without executing them
  --help, -h      Show this help message

Environment:
  ONEKEY_LINUX_X86_64_IMAGE       Docker image for non-Linux builds (default: rust:latest)
  ONEKEY_LINUX_X86_64_OUTPUT_DIR  Output directory (default: dist/linux-x86_64)
  ONEKEY_LINUX_X86_64_TARGET      Rust target triple (default: x86_64-unknown-linux-gnu)
EOF
}

dry_run=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dry-run|-n)
      dry_run=1
      shift
      ;;
    --help|-h)
      usage
      exit 0
      ;;
    *)
      echo "unknown argument: $1" >&2
      usage >&2
      exit 1
      ;;
  esac
done

script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
repo_root="$(cd -- "${script_dir}/.." && pwd)"
target_triple="${ONEKEY_LINUX_X86_64_TARGET:-x86_64-unknown-linux-gnu}"
docker_image="${ONEKEY_LINUX_X86_64_IMAGE:-rust:latest}"
output_dir="${ONEKEY_LINUX_X86_64_OUTPUT_DIR:-dist/linux-x86_64}"

if [[ "${output_dir}" != /* ]]; then
  output_dir="${repo_root}/${output_dir}"
fi

required_web_files=(
  "web/dist/index.html"
  "web/dist/app.js"
  "web/dist/style.css"
)

cargo_args=(
  build
  --locked
  --release
  --target "${target_triple}"
  -p onekey-files-server
  -p onekey-files-agent
)

run_cmd() {
  if [[ "${dry_run}" -eq 1 ]]; then
    printf '+'
    for arg in "$@"; do
      printf ' %q' "${arg}"
    done
    printf '\n'
    return 0
  fi

  "$@"
}

require_file() {
  local path="$1"

  if [[ ! -f "${path}" ]]; then
    echo "missing required file: ${path}" >&2
    echo "please run \`cd web-ui && npm run build\` first" >&2
    exit 1
  fi
}

install_artifact() {
  local mode="$1"
  local src="$2"
  local dst="$3"

  if [[ "${dry_run}" -eq 1 ]]; then
    printf '+ install -m %q %q %q\n' "${mode}" "${src}" "${dst}"
    return 0
  fi

  if [[ ! -f "${src}" ]]; then
    echo "missing build artifact: ${src}" >&2
    exit 1
  fi

  install -m "${mode}" "${src}" "${dst}"
}

for relative_path in "${required_web_files[@]}"; do
  require_file "${repo_root}/${relative_path}"
done

host_os="$(uname -s)"
host_arch="$(uname -m)"

if [[ "${host_os}" == "Linux" && "${host_arch}" == "x86_64" ]]; then
  echo "building with native Linux x86_64 toolchain"
  (
    cd "${repo_root}"
    run_cmd cargo "${cargo_args[@]}"
  )
else
  if ! command -v docker >/dev/null 2>&1; then
    echo "docker is required for non-Linux-x86_64 hosts" >&2
    exit 1
  fi

  echo "building with Docker linux/amd64 environment"
  docker_cmd=(
    docker run --rm
    --platform linux/amd64
    -u "$(id -u):$(id -g)"
    -e CARGO_HOME=/tmp/cargo-home
    -e RUSTUP_HOME=/usr/local/rustup
    -e PATH=/usr/local/cargo/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
    -v "${repo_root}:/workspace"
    -w /workspace
    "${docker_image}"
    cargo
    "${cargo_args[@]}"
  )
  run_cmd "${docker_cmd[@]}"
fi

artifact_root="${repo_root}/target/${target_triple}/release"
run_cmd mkdir -p "${output_dir}"
install_artifact 755 "${artifact_root}/onekey-files-server" "${output_dir}/onekey-files-server"
install_artifact 755 "${artifact_root}/onekey-files-agent" "${output_dir}/onekey-files-agent"
install_artifact 644 "${repo_root}/onekey-file-agent.example.yaml" "${output_dir}/onekey-file-agent.example.yaml"

echo "linux x86_64 artifacts are available in: ${output_dir}"
