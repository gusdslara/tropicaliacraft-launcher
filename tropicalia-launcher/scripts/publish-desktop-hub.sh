#!/usr/bin/env bash
# Signs the desktop bundles of a published GitHub Release and sends them to apps.gustavolara.pro, where
# the installed apps look for updates. Run it on the machine that has the updater key.
#   scripts/publish-desktop-hub.sh 0.1.8 "Release notes"
set -euo pipefail
version="${1:?version, e.g. 0.1.8}"; notes="${2:?release notes}"
launcher="$(cd "$(dirname "$0")/.." && pwd)"
key="${TROPICALIA_UPDATER_KEY:-$HOME/.config/gustavolara-apps/tauri/tropicalia-launcher.key}"
hub="${APPS_HUB:-$launcher/../../apps-hub}"
# A different key would be refused by every installed app: never generate one here.
[[ -f "$key" ]] || { echo "Updater key not found: $key" >&2; exit 1; }
[[ -f "$hub/publish.py" ]] || { echo "apps-hub not found: $hub" >&2; exit 1; }
dir="$(mktemp -d)"; trap 'rm -rf "$dir"' EXIT
cd "$launcher"
gh release download "v$version" -D "$dir"
(cd "$dir" && sha256sum --quiet -c SHA256SUMS.txt)
bundles=(
  "linux-x86_64 TropicaliaLauncher_${version}_amd64.AppImage"
  "windows-x86_64 TropicaliaLauncher_${version}_x64-setup.exe"
  "darwin-aarch64 TropicaliaLauncher_${version}_aarch64.app.tar.gz"
  "darwin-x86_64 TropicaliaLauncher_${version}_x64.app.tar.gz"
)
for b in "${bundles[@]}"; do bunx tauri signer sign -f "$key" -p "" "$dir/${b#* }" >/dev/null; done
for b in "${bundles[@]}"; do
  python3 "$hub/publish.py" --no-sync tauri tropicalia-launcher "$dir/${b#* }" --sig "$dir/${b#* }.sig" \
    --target "${b%% *}" --version "$version" --notes "$notes"
done
python3 "$hub/publish.py" sync
