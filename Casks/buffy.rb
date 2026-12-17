# Buffy ships unsigned, so homebrew/cask will not accept her: that channel
# requires apps to pass Gatekeeper checks. This cask lives in Buffy's own tap,
# which Homebrew allows but still quarantines, so the first launch asks for
# approval in System Settings → Privacy & Security.
cask "buffy" do
  arch arm: "arm64", intel: "x64"

  version "4.0.0"
  sha256 arm:   "2eeffb0a19bf6b14fdbe03d034a38e62de82f5ead84d99d6d4b33b65914ee8a5",
         intel: "939e03f7f49a8b5d81cf7c3e36147939f2e5ecf22d2153bd05fd13e4d43cf021"

  url "https://github.com/slayyyyer/buffy/releases/download/v#{version}/Buffy-#{version}-mac-#{arch}.dmg"
  name "Buffy"
  desc "Desktop companion for Claude Code, Gemini CLI, Cursor, and Freebuff"
  homepage "https://github.com/slayyyyer/buffy"

  # Electron 45 requires macOS 13, and Buffy updates herself through
  # electron-updater, so Homebrew leaves later versions to the app.
  auto_updates true
  depends_on macos: :ventura

  app "Buffy.app"

  zap trash: [
    "~/.buffy",
    "~/Library/Application Support/Buffy",
    "~/Library/Caches/com.slayyyyer.buffy",
    "~/Library/Preferences/com.slayyyyer.buffy.plist",
  ]
end
