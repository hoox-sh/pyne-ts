# DRAFT — not published. This file belongs in hoox-sh/homebrew-tap as
# Formula/pyne-ts.rb once the owner creates that tap and the first
# binaries are released. Do not copy to a live tap until every
# TODO_SHA256 below is replaced from the release's SHA256SUMS.
#
# Bumping: see ../UPDATING.md.

class PyneTs < Formula
  desc "PyneTS — TypeScript/Bun Pine Script library and CLI"
  homepage "https://github.com/hoox-sh/pyne-ts"
  version "0.11.1"
  license "AGPL-3.0-or-later"

  on_macos do
    on_arm do
      url "https://github.com/hoox-sh/pyne-ts/releases/download/v#{version}/pyne-ts-darwin-arm64.tar.gz"
      sha256 "TODO_SHA256_pyne-ts-darwin-arm64.tar.gz"
    end
    on_intel do
      odie "pyne-ts has no darwin-x64 build. Use `bun add -g @hoox-sh/pyne-ts` (requires Bun) or `npm install -g @hoox-sh/pyne-ts` (library + Bun-shebang CLI; the CLI needs Bun on PATH)."
    end
  end

  on_linux do
    on_intel do
      url "https://github.com/hoox-sh/pyne-ts/releases/download/v#{version}/pyne-ts-linux-x64.tar.gz"
      sha256 "TODO_SHA256_pyne-ts-linux-x64.tar.gz"
    end
    on_arm do
      url "https://github.com/hoox-sh/pyne-ts/releases/download/v#{version}/pyne-ts-linux-arm64.tar.gz"
      sha256 "TODO_SHA256_pyne-ts-linux-arm64.tar.gz"
    end
  end

  def install
    dir = Dir["pyne-ts-*/"].first || "."
    bin.install "#{dir}pyne-ts"
    pkgshare.install "#{dir}LICENSE", "#{dir}NOTICE", "#{dir}SOURCE.txt"
  end

  def caveats
    <<~EOS
      Binaries are not code-signed or notarized. macOS may block the first run:
      right-click the binary and choose Open, or clear the quarantine flag:
        xattr -d com.apple.quarantine "$(brew --prefix)/bin/pyne-ts"

      AGPL-3.0-or-later. Corresponding source is the git tag this release was
      built from; LICENSE, NOTICE and SOURCE.txt ship in the archive (installed
      to #{pkgshare}).
    EOS
  end

  test do
    assert_match version.to_s, shell_output("#{bin}/pyne-ts info")
  end
end
