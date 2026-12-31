#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MOBILE_DIR="$ROOT_DIR/apps/mobile"

pnpm_cmd() {
  if command -v corepack >/dev/null 2>&1; then
    corepack pnpm "$@"
  else
    pnpm "$@"
  fi
}

usage() {
  cat <<'EOF'
Usage: scripts/mobile/ios-build.sh <command> [options]

Commands:
  doctor                              Check local Xcode, CocoaPods, signing, simulators, and devices
  prebuild [--clean] [--no-install]   Generate apps/mobile/ios via Expo prebuild
  device [--device NAME] [--release] [--clean]
                                      Build and install Nook on a connected iPhone/iPad
  simulator [--device NAME] [--release] [--clean]
                                      Build and launch Nook on an iOS Simulator
  sim-build [--clean]                 Build an unsigned Release simulator .app (used by CI)

Environment overrides:
  EXPO_PUBLIC_NOOK_SERVER_URL         Override default self-hosted URL (default: https://nook.neight.site)
EOF
}

require_xcode() {
  if ! command -v xcodebuild >/dev/null 2>&1; then
    echo "error: xcodebuild not found. Install Xcode from the App Store and run xcode-select --install." >&2
    exit 1
  fi
}

require_cocoapods() {
  if ! command -v pod >/dev/null 2>&1; then
    echo "error: CocoaPods (pod) is not installed. Run: brew install cocoapods" >&2
    exit 1
  fi
}

ensure_deps() {
  if [[ ! -d "$ROOT_DIR/node_modules" ]]; then
    echo "==> Installing workspace dependencies"
    (cd "$ROOT_DIR" && pnpm_cmd install --frozen-lockfile)
  fi
  echo "==> Building @kaneo/editor"
  (cd "$ROOT_DIR" && pnpm_cmd --filter @kaneo/editor build)
}

cmd_doctor() {
  echo "==> Nook iOS Toolchain Doctor"
  if command -v xcodebuild >/dev/null 2>&1; then
    echo "[ok] $(xcodebuild -version | tr '\n' ' ')"
  else
    echo "[missing] xcodebuild (install Xcode)"
  fi

  if command -v pod >/dev/null 2>&1; then
    echo "[ok] CocoaPods $(pod --version)"
  else
    echo "[missing] CocoaPods -> install with: brew install cocoapods"
  fi

  if command -v corepack >/dev/null 2>&1; then
    echo "[ok] corepack pnpm $(corepack pnpm --version)"
  elif command -v pnpm >/dev/null 2>&1; then
    echo "[ok] pnpm $(pnpm --version)"
  else
    echo "[missing] pnpm / corepack"
  fi

  echo ""
  echo "==> Apple Code Signing Identities"
  security find-identity -v -p codesigning 2>&1 || true

  echo ""
  echo "==> iOS Simulator Runtimes"
  local runtimes
  runtimes="$(xcrun simctl list runtimes iOS 2>&1 || true)"
  echo "$runtimes"
  if ! echo "$runtimes" | grep -q "iOS"; then
    echo "hint: install an iOS Simulator runtime with: xcodebuild -downloadPlatform iOS"
  fi

  echo ""
  echo "==> Physical iOS Devices"
  xcrun devicectl list devices 2>&1 || true
}

cmd_prebuild() {
  local clean_flag=""
  local no_install_flag=""
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --clean) clean_flag="--clean" ;;
      --no-install) no_install_flag="--no-install" ;;
      *) echo "Unknown option: $1" >&2; exit 1 ;;
    esac
    shift
  done

  if [[ -z "$no_install_flag" ]]; then
    require_cocoapods
  fi
  ensure_deps

  local args=(prebuild --platform ios)
  [[ -n "$clean_flag" ]] && args+=("$clean_flag")
  [[ -n "$no_install_flag" ]] && args+=("$no_install_flag")

  echo "==> Running expo ${args[*]}"
  (cd "$ROOT_DIR" && pnpm_cmd --filter @kaneo/mobile exec expo "${args[@]}")
}

cmd_run_ios() {
  local target="$1"
  shift
  local device=""
  local configuration="Debug"
  local clean="false"

  while [[ $# -gt 0 ]]; do
    case "$1" in
      --device)
        device="${2:-}"
        shift
        ;;
      --release) configuration="Release" ;;
      --clean) clean="true" ;;
      *) echo "Unknown option: $1" >&2; exit 1 ;;
    esac
    shift
  done

  require_xcode
  require_cocoapods
  ensure_deps

  if [[ "$clean" == "true" ]]; then
    (cd "$ROOT_DIR" && pnpm_cmd --filter @kaneo/mobile exec expo prebuild --platform ios --clean)
  fi

  if [[ "$target" == "simulator" ]]; then
    if ! xcrun simctl list runtimes iOS 2>/dev/null | grep -q "iOS"; then
      echo "error: No iOS Simulator runtime is installed. Run: xcodebuild -downloadPlatform iOS" >&2
      exit 1
    fi
  fi

  local args=(run:ios --configuration "$configuration")
  if [[ "$target" == "device" ]]; then
    if [[ -n "$device" ]]; then
      args+=(--device "$device")
    else
      args+=(--device)
    fi
  elif [[ -n "$device" ]]; then
    args+=(--device "$device")
  fi

  echo "==> Running expo ${args[*]}"
  (cd "$ROOT_DIR" && pnpm_cmd --filter @kaneo/mobile exec expo "${args[@]}")
}

cmd_sim_build() {
  local clean="false"
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --clean) clean="true" ;;
      *) echo "Unknown option: $1" >&2; exit 1 ;;
    esac
    shift
  done

  require_xcode
  require_cocoapods
  ensure_deps

  if [[ "$clean" == "true" || ! -d "$MOBILE_DIR/ios" ]]; then
    (cd "$ROOT_DIR" && pnpm_cmd --filter @kaneo/mobile exec expo prebuild --platform ios --clean)
  fi

  local derived_data="$MOBILE_DIR/ios/build"
  echo "==> Building Release simulator app"
  xcodebuild \
    -workspace "$MOBILE_DIR/ios/Nook.xcworkspace" \
    -scheme Nook \
    -configuration Release \
    -sdk iphonesimulator \
    -derivedDataPath "$derived_data" \
    CODE_SIGNING_ALLOWED=NO \
    build

  echo "==> Built: $derived_data/Build/Products/Release-iphonesimulator/Nook.app"
}

CMD="${1:-help}"
shift || true

case "$CMD" in
  doctor) cmd_doctor "$@" ;;
  prebuild) cmd_prebuild "$@" ;;
  device) cmd_run_ios device "$@" ;;
  simulator) cmd_run_ios simulator "$@" ;;
  sim-build) cmd_sim_build "$@" ;;
  help|-h|--help) usage ;;
  *)
    echo "Unknown command: $CMD" >&2
    usage >&2
    exit 1
    ;;
esac
