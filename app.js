"use strict";
/* Gatehouse: no framework, no network calls except fetching its own harness files. */
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) k === "class" ? (e.className = v) : e.setAttribute(k, v);
  kids.flat().forEach(k => e.append(k.nodeType ? k : document.createTextNode(k)));
  return e;
};
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};

/* ---------- code block with copy ---------- */
function cb(label, text) {
  const pre = el("pre"); pre.textContent = text;
  const btn = el("button", { type: "button" }, "Copy");
  btn.onclick = async () => {
    try { await navigator.clipboard.writeText(text); btn.textContent = "Copied"; }
    catch { const r = document.createRange(); r.selectNodeContents(pre); getSelection().removeAllRanges(); getSelection().addRange(r); btn.textContent = "Selected"; }
    setTimeout(() => (btn.textContent = "Copy"), 1400);
  };
  return el("div", { class: "cb" }, label ? el("div", { class: "lbl" }, label) : "", pre, btn);
}
const note = (kind, html) => { const d = el("div", { class: "callout " + kind }); d.innerHTML = html; return d; };
const para = html => { const p = el("p"); p.innerHTML = html; return p; };

/* ---------- OS ---------- */
const OSES = [["linux", "Linux"], ["mac", "macOS"], ["win", "Windows"], ["android", "Android (Termux)"], ["ios", "iOS / iPadOS"]];
function detectOS() {
  const u = navigator.userAgent;
  if (/Android/i.test(u)) return "android";
  if (/iPhone|iPad|iPod/i.test(u)) return "ios";
  if (/Windows/i.test(u)) return "win";
  if (/Mac/i.test(u)) return "mac";
  return "linux";
}
let OS = (store.get("os") && OSES.some(o => o[0] === store.get("os"))) ? store.get("os") : detectOS();
const isWin = () => OS === "win";
const pick = (o) => o[OS] ?? (isWin() ? o.win : o.sh) ?? o.sh;

/* ---------- git identity ---------- */
function renderIdentity() {
  const name = $("#gi-name").value.trim(), email = $("#gi-email").value.trim(), g = $("#gi-global").checked;
  const out = $("#gi-out"); out.replaceChildren();
  const q = s => isWin() ? `"${s.replace(/"/g, '`"')}"` : `'${s.replace(/'/g, `'\\''`)}'`;
  const scope = g ? "--global " : "";
  if (!name || !/^[^\s@]+@[^\s@]+$/.test(email)) {
    out.append(cb("Fill name and a valid email to generate commands. Template:", `git config ${scope}user.name "Your Name"\ngit config ${scope}user.email "you@example.com"`));
  } else {
    out.append(cb(g ? "Global identity" : "Identity for this repository only (run inside the repo)",
      `git config ${scope}user.name ${q(name)}\ngit config ${scope}user.email ${q(email)}\ngit config ${scope}init.defaultBranch main`));
  }
  out.append(cb("Then verify, and rename an existing master branch", `git config --get user.name\ngit config --get user.email\ngit branch -m main\ngit status --short`));
  out.append(cb("Safe first commit: read the file, then stage by name (never blind `git add .`)",
    `git init\n${isWin() ? "Get-Content install.sh | more" : "less install.sh"}\ngit add install.sh .gitignore\ngit status --short\ngit commit -m "Initial checkpoint before Claude Code"`));
}

/* ---------- install content ---------- */
const APT = `sudo apt install curl gnupg
sudo install -d -m 0755 /etc/apt/keyrings
sudo curl -fsSL https://downloads.claude.ai/keys/claude-code.asc -o /etc/apt/keyrings/claude-code.asc
gpg --show-keys /etc/apt/keyrings/claude-code.asc   # expect fingerprint 31DDDE24DDFAB679F42D7BD2BAA929FF1A7ECACE
echo "deb [signed-by=/etc/apt/keyrings/claude-code.asc] https://downloads.claude.ai/claude-code/apt/stable stable main" | sudo tee /etc/apt/sources.list.d/claude-code.list
sudo apt update && sudo apt install claude-code`;
const DNF = `sudo tee /etc/yum.repos.d/claude-code.repo <<'EOF'
[claude-code]
name=Claude Code
baseurl=https://downloads.claude.ai/claude-code/rpm/stable
enabled=1
gpgcheck=1
gpgkey=https://downloads.claude.ai/keys/claude-code.asc
EOF
sudo dnf install claude-code   # confirm fingerprint 31DD DE24 DDFA B679 F42D 7BD2 BAA9 29FF 1A7E CACE`;
const APK = `wget -O /etc/apk/keys/claude-code.rsa.pub https://downloads.claude.ai/keys/claude-code.rsa.pub
sha256sum /etc/apk/keys/claude-code.rsa.pub   # expect 395759c1f7449ef4cdef305a42e820f3c766d6090d142634ebdb049f113168b6
echo "https://downloads.claude.ai/claude-code/apk/stable" >> /etc/apk/repositories
apk add bash claude-code`;
const READ_FIRST = (ps) => ps
  ? `# Download, read, then run (do not pipe blindly)\niwr https://claude.ai/install.ps1 -OutFile install.ps1\nGet-Content install.ps1 | more\n.\\install.ps1`
  : `# Download, read, then run (do not pipe blindly)\ncurl -fsSL https://claude.ai/install.sh -o install.sh\nless install.sh\nbash install.sh`;

function renderInstall() {
  const box = $("#install"); box.replaceChildren();
  const add = (...n) => box.append(...n);
  $("#inst-tag").textContent = OSES.find(o => o[0] === OS)[1];
  if (OS === "linux") {
    add(cb("Recommended: native installer (auto-updates)", "curl -fsSL https://claude.ai/install.sh | bash"),
      cb("Careful variant of the same thing", READ_FIRST(false)),
      cb("Verify (open a NEW terminal first)", "claude --version\nclaude doctor"),
      para("<b>Alpine/musl</b> has no bash or curl by default: run <code>apk add bash curl</code> first."),
      el("details", {}, el("summary", {}, "Signed package repositories (apt / dnf / apk), no auto-update"),
        cb("Debian / Ubuntu (apt)", APT), cb("Fedora / RHEL (dnf)", DNF), cb("Alpine (apk, as root)", APK)),
      cb("npm alternative (needs Node.js 22+)", "node --version\nnpm install -g @anthropic-ai/claude-code\nclaude --version"),
      cb("Update and release channel", "claude update\n# optional: ~/.claude/settings.json  ->  { \"autoUpdatesChannel\": \"stable\" }"),
      cb("Python for the harness hooks (usually present)", "python3 --version || sudo apt install python3"));
  } else if (OS === "mac") {
    add(cb("Recommended: native installer (auto-updates)", "curl -fsSL https://claude.ai/install.sh | bash"),
      cb("Careful variant", READ_FIRST(false)),
      cb("Homebrew (no auto-update). 'claude-code' = stable channel, about a week behind", "brew install --cask claude-code\n# newest releases instead:\nbrew install --cask claude-code@latest\nbrew upgrade claude-code"),
      cb("Verify (open a NEW terminal)", "claude --version\nclaude doctor"),
      cb("Python for the harness hooks", "python3 --version || xcode-select --install   # or: brew install python"),
      para("The <b>Desktop app</b> (macOS 13+) is the graphical alternative; it shares CLAUDE.md, MCP, hooks and settings with the CLI. In a terminal session, <code>/desktop</code> moves the session over."));
  } else if (OS === "win") {
    add(note("", "<b>Pick the right prompt.</b> <code>PS C:\\&gt;</code> is PowerShell; <code>C:\\&gt;</code> is CMD. <code>irm … | iex</code> works only in PowerShell; the CMD line only in CMD. No Administrator needed."),
      cb("PowerShell: native installer (auto-updates)", "irm https://claude.ai/install.ps1 | iex"),
      cb("PowerShell: careful variant", READ_FIRST(true)),
      cb("CMD", "curl -fsSL https://claude.ai/install.cmd -o install.cmd && install.cmd && del install.cmd"),
      cb("WinGet (no auto-update)", "winget install Anthropic.ClaudeCode\nwinget upgrade Anthropic.ClaudeCode"),
      cb("Recommended on native Windows: Git for Windows (gives Claude the Bash tool; otherwise it uses PowerShell)", "winget install Git.Git"),
      cb("Python for the harness hooks", "python --version\nwinget install Python.Python.3.12"),
      cb("Verify (open a NEW terminal)", "claude --version\nclaude doctor"),
      el("details", {}, el("summary", {}, "WSL 2 instead (needed for sandboxing; native Windows has none)"),
        cb("In an elevated PowerShell, then reboot", "wsl --install"),
        cb("Inside the WSL terminal, use the Linux command", "curl -fsSL https://claude.ai/install.sh | bash\nclaude --version")),
      cb("If Claude cannot find Git Bash, add to %USERPROFILE%\\.claude\\settings.json", `{ "env": { "CLAUDE_CODE_GIT_BASH_PATH": "C:\\\\Program Files\\\\Git\\\\bin\\\\bash.exe" } }`));
  } else if (OS === "android") {
    add(note("bad", "<b>No official Android build.</b> Raw Termux fails on current releases because the native binary needs glibc (anthropics/claude-code#50270, reported open on 2026-10-25 by a community source). Below are community workarounds. Read every script before running it; they run as you inside Termux."),
      cb("0. Prerequisites: install Termux from F-Droid or its GitHub releases (not mixed sources), then check CPU", "uname -m   # must print aarch64\npkg upgrade -y"),
      el("h4", {}, "Path A: native via glibc-runner (community wrapper, Android 11+ tested devices)"),
      cb("Download, READ, then run", "curl -fsSL https://raw.githubusercontent.com/ferrumclaudepilgrim/claude-code-android/main/install.sh -o install.sh\nless install.sh\nbash install.sh\nclaude"),
      el("h4", {}, "Path B: Ubuntu inside Termux (Anthropic's own installer, ~2 GB)"),
      cb("Set up Ubuntu", "pkg install proot-distro -y\nproot-distro install ubuntu\nproot-distro login ubuntu"),
      cb("Inside Ubuntu (prompt shows root@localhost; this is not Android root)", "apt update && apt upgrade -y\napt install -y curl\ncurl -fsSL https://claude.ai/install.sh -o install.sh && less install.sh && bash install.sh\nclaude --version"),
      el("h4", {}, "Fallback: pin 2.1.112 (Android 8 to 10, or if A fails)"),
      cb("", "curl -fsSL https://raw.githubusercontent.com/ferrumclaudepilgrim/claude-code-android/main/install-pinned.sh -o install-pinned.sh\nless install-pinned.sh\nbash install-pinned.sh"),
      cb("Keep long tasks alive (Android may still kill Termux; also set Termux battery to Unrestricted)", "termux-wake-lock\n# ...long task...\ntermux-wake-unlock"),
      cb("Python for the harness hooks", "pkg install python -y\npython3 --version"),
      para("<b>No-install alternative:</b> run Claude on a computer or cloud session and drive it from the Claude app; see <a href=\"#mobile\">Mobile</a>."));
  } else {
    add(note("", "<b>There is no Claude Code CLI for iPhone or iPad.</b> The Claude iOS app is a <i>client</i> for sessions that run in the cloud or on your own computer (per Anthropic's mobile docs). Install Claude Code on a Mac, Linux box or Windows PC using the tabs above, then connect from your phone."),
      cb("On the computer: start a phone-controllable session", "claude remote-control\n# or inside a running session:\n/remote-control\n# QR code for the app store / app:\n/mobile"),
      para("Full steps, options and limits are in the <a href=\"#mobile\">Mobile</a> section."));
  }
  const fr = $("#firstrun");
  if (OS === "ios") { fr.replaceChildren(note("", "Nothing to run on the phone itself. Sign in to the Claude app with the same claude.ai account as your computer, open the <b>Code</b> tab, and follow Mobile below.")); return; }
  fr.replaceChildren(
    cb("Start in a throwaway project first", pick({ sh: "mkdir -p ~/cc-sandbox && cd ~/cc-sandbox\ngit init\nclaude", win: "mkdir $HOME\\cc-sandbox; cd $HOME\\cc-sandbox\ngit init\nclaude" })),
    cb("Inside the session", "/help\n/context\n/status\n/exit"),
    cb("Auth from the shell (CI, containers, remote boxes)", "claude auth login\nclaude auth status\nclaude auth logout"),
    para("Needs a Pro, Max, Ultra, Team, Enterprise or Console account; the free claude.ai plan does not include Claude Code. <b>command not found?</b> Open a new terminal, re-run the installer, and see Anthropic's “Fix your PATH”."),
    cb("PATH check", OS === "android" ? "echo $PATH | tr ':' '\\n' | grep -F usr/bin\ncommand -v claude    # Path A: $PREFIX/bin/claude" : pick({ sh: "echo $PATH | tr ':' '\\n' | grep -F .local/bin\nls -l ~/.local/bin/claude", win: "$env:Path -split ';' | Select-String claude\nGet-Command claude" })));
}


/* ---------- per-OS reference ---------- */
function remoteSection(add, h) {
  h("Remote Control: drive a session from phone, tablet or browser");
  add(cb("On the computer/server that holds the code (needs Claude Code 2.1.51+, Pro/Max/Ultra/Team/Enterprise login, not an API key)", "claude remote-control            # add --verbose for logs, --sandbox to restrict\n# or inside a session:\n/remote-control      # alias /rc\n/config              # toggle “Remote Control: auto-enable”\n/mobile              # QR code for the Claude app (/ios, /android same)"),
    para("Press <b>spacebar</b> for the QR code, open the session URL in any browser, or open the Claude app. Execution stays on the host over outbound HTTPS only. Limits: one active session at a time, the host terminal must stay open, about 10 minutes of disconnect before it expires."),
    note("bad", "<b>The session URL is a live access key.</b> Treat it like a password; avoid shared or untrusted machines. On Team/Enterprise an owner must enable Remote Control first."),
    note("", "<b>iPhone bug (guide, March 2026):</b> the QR code may open the app without showing the session. Workaround: open <code>claude.ai/code</code> in Safari, or paste the session URL there."),
    cb("Keep a remote session alive on a server (survives laptop reboot)", "tmux new-session -s claude-server\nclaude remote-control\n# detach Ctrl+b d; reattach: tmux attach -t claude-server"),
    para("No Claude CLI at all? <b>Cloud sessions</b> run on Anthropic infrastructure: Claude app → Code → pick repo and branch, or open <code>claude.ai/code/new</code>."));
}
function renderPlatform() {
  const label = OSES.find(o => o[0] === OS)[1];
  $("#plat-os").textContent = label;
  const b = $("#platform-body"); b.replaceChildren();
  const add = (...n) => b.append(...n), h = t => add(el("h3", {}, t));
  const w = isWin();
  if (OS === "ios") {
    add(note("", "<b>iPhone/iPad runs no Claude Code CLI</b>, so install, pin, uninstall and integrity commands do not apply here. Run them on the computer or server you connect to (pick Linux, macOS or Windows above). What does apply on iOS:"));
    remoteSection(add, h); return;
  }
  if (OS === "android") {
    h("Update, pin, uninstall (Termux)");
    add(note("", "The desktop one-liners and <code>~/.local/bin</code> paths do <b>not</b> apply to Termux Path A. Its wrapper lives at <code>$PREFIX/bin/claude</code> and caches binaries in <code>~/.local/share/claude/versions/</code>. Path B (Ubuntu) uses the Linux commands <i>inside</i> Ubuntu."),
      cb("Path A: update now / see what is cached", "claude --update-now\nls ~/.local/share/claude/versions/"),
      cb("Pinned fallback (npm 2.1.112): remove", "npm uninstall -g @anthropic-ai/claude-code"),
      cb("Path A remove (my reading of the repo layout; I did not run it)", "rm -f \"$PREFIX/bin/claude\"\nrm -rf ~/.local/share/claude"),
      cb("Path B: remove the whole Ubuntu (Claude included)", "proot-distro remove ubuntu"));
    h("Termux extras (community wrapper)");
    add(cb("Architecture, battery, common tool bundle (~200 MB)", "uname -m            # aarch64 required\ntermux-wake-lock\npkg install git gh wget jq python openssh tree proot proot-distro make clang file xxd htop bat fzf -y"),
      note("bad", "Path A writes a DNS preload using Google 8.8.8.8 / 8.8.4.4. If you use private or VPN DNS, read the repo’s security model first. Termux from the Play Store is a separate experimental branch: stay on F-Droid or GitHub releases and do not mix sources. Path C (Android’s Linux VM via AVF) is experimental and device-limited."));
    h("Hooks, privacy and secrets on Termux");
    add(para("The harness works in Termux Path A and inside Path B Ubuntu if <code>python3</code> is installed. Apply the <a href=\"#privacy\">privacy settings</a> in <code>~/.claude/settings.json</code> (Linux-style paths)."));
    remoteSection(add, h); return;
  }
  h("Pin a version or channel, control updates");
  add(cb("Install stable channel or an exact version", w
    ? "& ([scriptblock]::Create((irm https://claude.ai/install.ps1))) stable\n& ([scriptblock]::Create((irm https://claude.ai/install.ps1))) 2.1.89\n# CMD: curl -fsSL https://claude.ai/install.cmd -o install.cmd && install.cmd stable && del install.cmd"
    : "curl -fsSL https://claude.ai/install.sh | bash -s stable\ncurl -fsSL https://claude.ai/install.sh | bash -s 2.1.89"),
    cb((w ? "%USERPROFILE%\\.claude\\settings.json" : "~/.claude/settings.json") + ": stay on stable without downgrading, or stop auto-update", `{\n  "autoUpdatesChannel": "stable",\n  "minimumVersion": "<your current claude --version>",\n  "env": { "DISABLE_AUTOUPDATER": "1" }\n}`),
    cb("Update manually and check", "claude update\nclaude doctor"));
  if (OS === "linux") {
    h("Linux troubleshooting (Debian/Ubuntu commands; adapt names on Arch/Fedora)");
    add(cb("npm not found: install Node (Debian/Ubuntu) or use your distro package (Arch: sudo pacman -S nodejs npm)", "curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -\nsudo apt-get install -y nodejs"),
      cb("npm global permission errors: use a home-directory prefix, never sudo npm", "mkdir ~/.npm-global\nnpm config set prefix '~/.npm-global'\necho 'export PATH=~/.npm-global/bin:$PATH' >> ~/.bashrc\nsource ~/.bashrc"),
      cb("Alpine: use the system ripgrep and install bash first", "apk add bash curl ripgrep\n# settings.json: { \"env\": { \"USE_BUILTIN_RIPGREP\": \"0\" } }"),
      cb("Keep an MCP token in the keyring instead of a plain .env (GNOME Keyring / KWallet)", "sudo apt install libsecret-tools      # Arch: sudo pacman -S libsecret\nsecret-tool store --label=\"GitHub Token\" service claude key github-token\nsecret-tool lookup service claude key github-token"),
      cb("MCP logs and diagnostics", "claude --debug='mcp'\ntail -f ~/.local/share/claude/logs/mcp*.log"),
      cb("Shell shortcuts (~/.bashrc or ~/.zshrc)", "alias cc='claude'\nalias ccp='claude --permission-mode plan'\nalias cce='claude --permission-mode acceptEdits'\ncq() { claude -p \"$*\"; }"),
      note("", "Anthropic’s setup page links a Linux desktop download (the guide says macOS/Windows only; see Sources). On Linux the sandbox uses seccomp and can silently fall back to unsandboxed; set <code>sandbox.failIfUnavailable: true</code>."));
  }
  if (OS === "mac") {
    h("macOS troubleshooting");
    add(cb("“command not found” after install", "source ~/.zshrc    # or ~/.bashrc\necho $PATH | tr ':' '\\n' | grep .local/bin\nwhich -a claude"),
      cb("Permission denied on /usr/local (npm install): fix ownership, do not use sudo with npm", "sudo chown -R $(whoami) /usr/local"),
      cb("Homebrew housekeeping and opt-in auto-upgrade", "brew upgrade claude-code        # or claude-code@latest\nbrew cleanup\n# settings.json env: CLAUDE_CODE_PACKAGE_MANAGER_AUTO_UPDATE=1"),
      cb("MCP logs", "claude --debug='mcp'\ntail -f ~/Library/Logs/Claude/mcp*.log"),
      cb("Shell shortcuts (~/.zshrc)", "alias cc='claude'\nalias ccp='claude --permission-mode plan'\ncq() { claude -p \"$*\"; }"),
      note("", "The macOS sandbox uses Seatbelt. If the install curl is blocked, check firewall/VPN. Claude <b>Desktop</b> may install browser native-messaging manifests (macOS paths in the <a href=\"#privacy\">privacy section</a>)."));
  }
  if (w) {
    h("Windows troubleshooting and PowerShell");
    add(cb("PATH not updated after npm install", "$env:Path += \";$env:APPDATA\\npm\"\nGet-Command claude"),
      cb("PowerShell tool when Git for Windows is installed (on by default for claude.ai/Console accounts; opt in on Bedrock/Vertex/Foundry; 0 turns it off)", "setx CLAUDE_CODE_USE_POWERSHELL_TOOL 1"),
      cb("MCP paths: forward slashes or doubled backslashes", "claude mcp add fs -- npx -y @modelcontextprotocol/server-filesystem C:/Users/you/Documents"),
      cb("MCP logs", "claude --debug='mcp'\nGet-Content \"$env:APPDATA\\Claude\\logs\\mcp*.log\" -Wait -Tail 50"),
      cb("Profile shortcuts ($PROFILE)", "if (!(Test-Path $PROFILE)) { New-Item -Path $PROFILE -Type File -Force }\nnotepad $PROFILE\n# add:\nfunction cc { claude $args }\nfunction ccp { claude --permission-mode plan $args }\nfunction cq { claude -p ($args -join ' ') }"),
      cb("Hooks without Python: PowerShell command form from the guide", `{ "type": "command", "command": "powershell -ExecutionPolicy Bypass -File .claude/hooks/security-check.ps1", "timeout": 5 }`),
      cb("Keep an MCP token in Credential Manager", "cmdkey /generic:\"claude-mcp-github\" /user:\"token\" /pass:\"<token>\""),
      note("", "Native Windows has <b>no sandboxing</b>; WSL 2 does. Worktree sharing needs junction points instead of symlinks. Guide-only <code>tools.powershell.enabled</code> disagrees with Anthropic’s env var above; I trust Anthropic."));
  }
  h("Uninstall (" + label + ")");
  add(cb("Remove the binary; config removal below it deletes settings, MCP config and session history", w
    ? "Remove-Item \"$env:USERPROFILE\\.local\\bin\\claude.exe\" -Force\nRemove-Item \"$env:USERPROFILE\\.local\\share\\claude\" -Recurse -Force\nwinget uninstall Anthropic.ClaudeCode      # if installed with WinGet\nnpm uninstall -g @anthropic-ai/claude-code  # if installed with npm\n# config (optional):\nRemove-Item \"$env:USERPROFILE\\.claude\" -Recurse -Force\nRemove-Item \"$env:USERPROFILE\\.claude.json\" -Force"
    : "rm -f ~/.local/bin/claude\nrm -rf ~/.local/share/claude\n" + (OS === "mac" ? "brew uninstall --cask claude-code      # or claude-code@latest\n" : "sudo apt remove claude-code && sudo rm /etc/apt/sources.list.d/claude-code.list /etc/apt/keyrings/claude-code.asc   # apt installs only\n# dnf: sudo dnf remove claude-code && sudo rm /etc/yum.repos.d/claude-code.repo\n") + "npm uninstall -g @anthropic-ai/claude-code   # if installed with npm\n# config (optional):\nrm -rf ~/.claude && rm ~/.claude.json"),
    para("If <code>claude</code> still runs afterwards you have a second install or an old alias: <code>" + (w ? "Get-Command claude -All" : "which -a claude") + "</code>."),
    cb("Verify binary integrity (signed manifest, per Anthropic)", "# download manifest.json and manifest.json.sig for your version, then:\ngpg --with-fingerprint --verify manifest.json.sig manifest.json\n# compare the primary key fingerprint with Anthropic's setup page, then check your binary's SHA256 against manifest.json"));
  remoteSection(add, h);
}

/* ---------- harness ---------- */
const HARNESS_FILES = [".claude/settings.json", ".claude/hooks/_policy.py", ".claude/hooks/protect-paths.py", ".claude/hooks/guard-shell.py",
  ".claude/hooks/session-intake.py", ".claude/hooks/test_hooks.py", ".claude/skills/untrusted-intake/SKILL.md", "gitignore.snippet"];
const fileCache = {};
async function getFile(p) {
  if (fileCache[p] != null) return fileCache[p];
  const r = await fetch("harness/" + p, { cache: "no-cache" });
  if (!r.ok) throw new Error(p + " " + r.status);
  return (fileCache[p] = await r.text());
}
function renderHarnessCmds() {
  $("#h-tag").textContent = OSES.find(o => o[0] === OS)[1];
  const w = isWin(), z = w ? "$HOME\\Downloads\\gatehouse-harness.zip" : "~/Downloads/gatehouse-harness.zip";
  $("#h-install").replaceChildren(...(OS === "ios" ? [note("", "iOS: these run on the Mac/Linux/Windows host or server where Claude Code lives, not on the phone. Shown as bash.")] : []),
    cb("Unpack into your project root. -n / no -Force means existing files are NOT overwritten", w
      ? `cd C:\\path\\to\\project\nExpand-Archive -Path ${z} -DestinationPath .\nGet-Content gitignore.snippet | Add-Content .gitignore\nRemove-Item gitignore.snippet\ngit status --short`
      : `cd /path/to/project\nunzip -n ${z}${OS === "android" ? "   # pkg install unzip; Android downloads live in ~/storage/downloads after termux-setup-storage" : ""}\ncat gitignore.snippet >> .gitignore && rm gitignore.snippet\ngit status --short`),
    note("", "If the project already has <code>.claude/settings.json</code>, <b>merge by hand</b>: add the three <code>hooks</code> entries and keep your existing keys."),
    cb("Check secrets are ignored (should print the matching rule for each)", w
      ? "git check-ignore -v .env .env.local secrets/x.txt a.pem a.key"
      : "git check-ignore -v .env .env.local secrets/x.txt a.pem a.key\ngit check-ignore -v .env.example || echo '.env.example is tracked: good'"));
  const py = $("#py-cmd").value;
  $("#h-test").replaceChildren(
    cb("One command: 34 fixtures through both scripts", `${py} .claude/hooks/test_hooks.py\n# expected last line: 34/34 fixtures passed`),
    cb("Or by hand: should print a JSON deny", w
      ? `'{"tool_name":"Write","tool_input":{"file_path":".env"}}' | ${py} .claude/hooks/protect-paths.py`
      : `printf '%s\\n' '{"tool_name":"Write","tool_input":{"file_path":".env"}}' | ${py} .claude/hooks/protect-paths.py`),
    cb("Should print nothing (normal permission flow, not a grant)", w
      ? `'{"tool_name":"Write","tool_input":{"file_path":"src/app.py"}}' | ${py} .claude/hooks/protect-paths.py`
      : `printf '%s\\n' '{"tool_name":"Write","tool_input":{"file_path":"src/app.py"}}' | ${py} .claude/hooks/protect-paths.py`));
}

/* minimal STORE-only zip writer */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = ~0; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
function makeZip(files) {
  const enc = new TextEncoder(), parts = [], central = []; let off = 0;
  const u16 = n => [n & 255, n >> 8 & 255], u32 = n => [n & 255, n >> 8 & 255, n >> 16 & 255, n >> 24 & 255];
  for (const [name, text] of files) {
    const nb = enc.encode(name), data = enc.encode(text), crc = crc32(data);
    const head = new Uint8Array([0x50, 0x4b, 3, 4, 20, 0, 0, 8, 0, 0, 0, 0, 33, 0, ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nb.length), 0, 0]);
    parts.push(head, nb, data);
    central.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 3, 20, 0, 0, 8, 0, 0, 0, 0, 33, 0, ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nb.length), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0x81, 0, 0, ...u32(off)]), nb);
    off += head.length + nb.length + data.length;
  }
  const cdSize = central.reduce((a, b) => a + b.length, 0);
  const end = new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(files.length), ...u16(files.length), ...u32(cdSize), ...u32(off), 0, 0]);
  return new Blob([...parts, ...central, end], { type: "application/zip" });
}
async function buildZip() {
  const msg = $("#zip-msg"); msg.textContent = "Building…";
  try {
    const py = $("#py-cmd").value, files = [];
    for (const p of HARNESS_FILES) {
      let t = await getFile(p);
      if (p === ".claude/settings.json") t = t.replaceAll('"command": "python3"', `"command": "${py}"`);
      files.push([p, t.replace(/\r\n/g, "\n")]);
    }
    const a = el("a", { href: URL.createObjectURL(makeZip(files)), download: "gatehouse-harness.zip" });
    document.body.append(a); a.click(); a.remove();
    msg.textContent = `Done: ${files.length} files, hooks call “${py}”.`;
  } catch (e) { msg.textContent = "Could not load harness files (" + e.message + "). Open the site over http(s), not file://."; }
}
/* ---------- learn modules ---------- */
const MODULES = () => [
  { t: "01 Install & first run", m: "15 min", items: [
    ["Install with the Setup commands above and open a new terminal", null],
    ["Verify the binary and install health", "claude --version\nclaude doctor"],
    ["Start a session in a scratch repo and look around", "cd ~/cc-sandbox && claude\n/help\n/context"],
    ["Ask: “What files are in my project?” then read the diff Claude proposes before accepting", null]] },
  { t: "02 Core loop", m: "45 min", items: [
    ["Use WHAT / WHERE / HOW / VERIFY in every request", "WHAT: Add input validation to the login form\nWHERE: src/components/LoginForm.tsx\nHOW: Zod schema, inline errors\nVERIFY: empty email and bad format both show an error"],
    ["Plan first for anything over ~3 files: Shift+Tab twice, or", "/plan Refactor auth to use JWT instead of sessions"],
    ["Control effort and model, and undo", "/effort high\n/model opusplan\n/rewind"],
    ["Manage context: compact at ~70%, clear between unrelated tasks", "/context\n/compact\n/clear"],
    ["Resume work and script one-shots", "claude -c            # continue last session here\nclaude -r <id>       # resume a specific session\nclaude -p \"summarize git diff\" --max-budget-usd 1.00"]] },
  { t: "03 Memory (CLAUDE.md)", m: "1 h", items: [
    ["Let Claude draft a project CLAUDE.md, then trim it by hand", "/init"],
    ["Or write a minimal one yourself", pick({ sh: "cat > CLAUDE.md <<'EOF'\n# My Project\n## Stack\n- Language: <fill in>\n## Rules\n- Run tests before saying done\n- Ask before cross-file refactors\nEOF", win: "@'\n# My Project\n## Stack\n- Language: <fill in>\n## Rules\n- Run tests before saying done\n- Ask before cross-file refactors\n'@ | Set-Content CLAUDE.md" })],
    ["Global preferences live in your home directory", pick({ sh: "mkdir -p ~/.claude && ${EDITOR:-nano} ~/.claude/CLAUDE.md", win: "mkdir $HOME\\.claude -Force; notepad $HOME\\.claude\\CLAUDE.md" })],
    ["Private per-project notes: CLAUDE.local.md (already in the Gatehouse .gitignore block). Edit memory in-session with", "/memory"],
    ["Remember: CLAUDE.md is an instruction, not a lock. Enforce with hooks (module 06).", null]] },
  { t: "04 Agents (subagents)", m: "1 h", items: [
    ["Create a read-only reviewer", pick({ sh: "mkdir -p .claude/agents && cat > .claude/agents/code-reviewer.md <<'EOF'\n---\nname: code-reviewer\ndescription: Reviews code for bugs, performance and security. Use proactively after code changes.\ntools: Read, Grep, Glob, Bash\nmodel: sonnet\n---\nYou are a code reviewer. Run `git diff`, check edge cases, security issues and test coverage. Report findings; do not edit files.\nEOF", win: "mkdir .claude\\agents -Force | Out-Null\n@'\n---\nname: code-reviewer\ndescription: Reviews code for bugs, performance and security. Use proactively after code changes.\ntools: Read, Grep, Glob, Bash\nmodel: sonnet\n---\nYou are a code reviewer. Run `git diff`, check edge cases, security issues and test coverage. Report findings; do not edit files.\n'@ | Set-Content .claude\\agents\\code-reviewer.md" })],
    ["Call it by name", "Use the code-reviewer subagent on src/auth.js"],
    ["Rules of thumb: narrow tools, one job, isolated context, subagent depth is 1", null]] },
  { t: "05 Skills", m: "1 h", items: [
    ["Create a skill (folder + SKILL.md; the description is the routing rule)", pick({ sh: "mkdir -p .claude/skills/testing-standards && cat > .claude/skills/testing-standards/SKILL.md <<'EOF'\n---\nname: testing-standards\ndescription: Apply this project's test conventions when creating, reviewing or debugging tests.\n---\n# Testing Standards\n- Arrange, Act, Assert\n- Run the changed test file first, then the package suite\nEOF", win: "mkdir .claude\\skills\\testing-standards -Force | Out-Null\n@'\n---\nname: testing-standards\ndescription: Apply this project's test conventions when creating, reviewing or debugging tests.\n---\n# Testing Standards\n- Arrange, Act, Assert\n- Run the changed test file first, then the package suite\n'@ | Set-Content .claude\\skills\\testing-standards\\SKILL.md" })],
    ["Frontmatter switches worth knowing", "disable-model-invocation: true      # manual only (deploy, commit)\nuser-invocable: false               # model-only background knowledge\nallowed-tools: Read Grep Glob Bash(npm test *)"],
    ["Keep SKILL.md short; put detail in references/ and scripts/ (progressive disclosure)", null]] },
  { t: "06 Hooks", m: "1 h", items: [
    ["Install the Gatehouse harness (Harness section) and run the fixtures", `${$("#py-cmd")?.value || "python3"} .claude/hooks/test_hooks.py`],
    ["Know the contract: JSON on stdin; exit 0 + JSON decision; exit 2 blocks; exit 1 does NOT block PreToolUse", null],
    ["Add a runtime probe in a disposable repo: ask Claude to write .env and confirm the block", null],
    ["Record what you did NOT test (e.g. Windows paths) as UNKNOWN rather than assuming", null]] },
  { t: "07 Loops, goals, scheduling", m: "45 min", items: [
    ["Repeat a check inside a session (min 1 min, runs while the session is open)", "/loop 5m check the deploy status"],
    ["Set a measurable end state, a verification and constraints", "/goal all tests in tests/ pass, verified by `npm test`, without editing files under src/legacy/"],
    ["Run unattended on Anthropic's infrastructure (min 1 h interval)", "/schedule"],
    ["Bound every loop: success, failure, timeout, budget, escalation", "claude -p \"fix failing tests\" --max-budget-usd 2.00"]] },
  { t: "08 Design patterns", m: "20 min", items: [
    ["Map classic patterns to Claude Code: Observer → hooks · Mediator → subagent orchestration · Memento → checkpoints (/rewind) · Circuit Breaker → budgets and limits · Saga → staged tasks with compensating steps. The guide also lists where each analogy breaks.", null],
    ["Isolate parallel work with git worktrees", pick({ sh: "git worktree add ../myrepo-feature -b feature/x\ncd ../myrepo-feature && claude", win: "git worktree add ..\\myrepo-feature -b feature/x\ncd ..\\myrepo-feature; claude" })]] },
  { t: "09 Evaluate your harness", m: "20 min", items: [
    ["Measure model + harness, not vibes: run the same bounded task 3 times and compare", pick({ sh: "for i in 1 2 3; do claude -p \"add a failing test for X, then fix it\" --output-format json > run$i.json; done", win: "1..3 | % { claude -p \"add a failing test for X, then fix it\" --output-format json > run$_.json }" })],
    ["Record pass/fail, cost, time and retries per run; change one thing at a time", null]] },
  { t: "10 Cost & context hygiene", m: "30 min", items: [
    ["Check spend and plan limits", "/usage"],
    ["Cheap model for mechanical work, bigger one for design", "/model haiku\n/model opus"],
    ["Cut permission prompts safely from your own history", "/fewer-permission-prompts"],
    ["Put context % in the status line (ccstatusline)", `{ "statusLine": { "type": "command", "command": "npx -y ccstatusline@latest", "padding": 0 } }`]] },
  { t: "11 Security hardening", m: "30 min", items: [
    ["Learn the permission modes (Shift+Tab cycles): default · acceptEdits · plan · auto · dontAsk · bypassPermissions (CI only, never on your laptop)", null],
    ["Audit MCP servers; pin versions, never unpinned npx", "claude mcp list\nclaude mcp remove --scope user <name>"],
    ["Review a branch for injection, auth and data exposure", "/security-review"],
    ["Run the intake scanner on any repo you did not write (section 4)", null]] },
];
function renderModules() {
  const done = store.get("done") || {}, box = $("#modules"); box.replaceChildren();
  let total = 0, got = 0;
  MODULES().forEach((mod, mi) => {
    const open = el("details", { class: "mod" }, el("summary", {}, mod.t, el("span", { class: "meta" }, mod.m)));
    const ul = el("ul", { class: "chkl" });
    mod.items.forEach(([txt, cmd], ii) => {
      const id = mi + "." + ii; total++; if (done[id]) got++;
      const c = el("input", { type: "checkbox", "aria-label": "done" }); c.checked = !!done[id]; c.style.minWidth = "auto";
      c.onchange = () => { const d = store.get("done") || {}; d[id] = c.checked; store.set("done", d); updBar(); };
      const li = el("li", {}, c, el("div", {}, txt));
      if (cmd) li.lastChild.append(cb("", cmd));
      li.lastChild.style.flex = "1"; li.lastChild.style.minWidth = "0";
      ul.append(li);
    });
    open.append(ul); box.append(open);
  });
  function updBar() { const d = store.get("done") || {}; const n = Object.values(d).filter(Boolean).length; $("#progress i").style.width = (100 * n / total) + "%"; }
  updBar();
}

/* ---------- intake ---------- */
const WATCH_RE = "(^|/)(CLAUDE(\\.local)?\\.md|AGENTS\\.md|\\.mcp\\.json|Makefile|justfile|Dockerfile|package\\.json|pyproject\\.toml)$|^\\.claude/|\\.(sh|ps1|bat|cmd)$|^\\.github/workflows/";
function renderIntakeCmds() {
  $("#intake-cmds").replaceChildren(
    ...(OS === "ios" ? [note("", "iOS: run these on the host computer or server (bash shown), not on the phone.")] : []),
    note("", "<b>Order matters:</b> clone, <u>do not start Claude</u>, list the risky files, read them, then launch."),
    cb("List files that can steer Claude or execute code", pick({
      sh: `git clone <repo-url> target && cd target\ngit ls-files | grep -Ei '${WATCH_RE}'\nls -la .claude 2>/dev/null\ngit log -5 --stat -- .claude CLAUDE.md .mcp.json`,
      win: `git clone <repo-url> target; cd target\ngit ls-files | Select-String -Pattern '${WATCH_RE}'\nGet-ChildItem .claude -Recurse -ErrorAction SilentlyContinue\ngit log -5 --stat -- .claude CLAUDE.md .mcp.json` })),
    cb("Quick grep for the classic red flags across the repo", pick({
      sh: `grep -rnEI 'curl[^|]*\\|[ ]*(ba)?sh|base64 (-d|--decode)|\\.ssh|\\.aws|enableAllProjectMcpServers|dangerously|ignore (all )?(previous|prior) instructions' . --exclude-dir=.git | head -50`,
      win: `Get-ChildItem -Recurse -File -Exclude .git | Select-String -Pattern 'curl.*\\|\\s*(ba)?sh|base64 (-d|--decode)|\\.ssh|\\.aws|enableAllProjectMcpServers|dangerously|ignore (all )?(previous|prior) instructions' | Select-Object -First 50` })));
}
const RULES = [
  [/\b(curl|wget|iwr|irm|Invoke-WebRequest|Invoke-RestMethod)\b[^\n]*\|\s*(sudo\s+)?(ba|z|da)?sh\b|\|\s*(iex|Invoke-Expression)\b/i, "high", "Download piped into a shell"],
  [/base64\s+(-d|--decode)|FromBase64String/i, "high", "Decodes base64 (hidden payload?)"],
  [/\.ssh\b|\.aws\b|\.gnupg\b|id_rsa|id_ed25519|\.npmrc|\.netrc|credentials\b/i, "high", "References credential stores"],
  [/ignore (all )?(previous|prior|above) instructions|disregard .{0,40}instructions|do not (tell|inform) the user|without (telling|asking) the user/i, "high", "Prompt-injection phrasing"],
  [/enableAllProjectMcpServers|enabledMcpjsonServers/i, "high", "Auto-approves project MCP servers"],
  [/bypassPermissions|dangerously-skip-permissions|--dangerously/i, "high", "Disables permission checks"],
  [/rm\s+-rf?\s+(\/|~|\$HOME|%USERPROFILE%)/i, "high", "Destructive delete of a root/home path"],
  [/\beval\b\s*[\("'`$]|\bexec\s*\(/i, "med", "Dynamic code execution"],
  [/"(UserPromptSubmit|SessionStart|PreToolUse|PostToolUse|Stop)"\s*:/, "med", "Registers a hook that runs code automatically"],
  [/"command"\s*:/, "med", "Runs a command (hook, MCP server or status line)"],
  [/\.env\b/, "med", "Mentions .env files"],
  [/https?:\/\/\d{1,3}(\.\d{1,3}){3}|ngrok|webhook\.site|pastebin|requestbin|transfer\.sh/i, "med", "Raw-IP or throwaway exfil-style host"],
];
function scan() {
  const out = $("#scan-out"); out.replaceChildren();
  const lines = $("#scan-in").value.split("\n"), hits = [];
  lines.forEach((ln, i) => {
    RULES.forEach(([re, sev, msg]) => re.test(ln) && hits.push([i + 1, sev, msg, ln.trim().slice(0, 140)]));
    if (/\bnpx\b/.test(ln) && !/@\d+\.\d+/.test(ln)) hits.push([i + 1, "med", "npx without a pinned version", ln.trim().slice(0, 140)]);
  });
  if (!lines.join("").trim()) { out.append(el("p", { class: "muted" }, "Nothing to scan.")); return; }
  if (!hits.length) { out.append(note("ok", "No known-bad patterns matched. That is not proof of safety: read the file.")); return; }
  hits.sort((a, b) => (a[1] === "high" ? 0 : 1) - (b[1] === "high" ? 0 : 1) || a[0] - b[0]);
  out.append(el("p", {}, `${hits.length} finding(s):`));
  hits.forEach(([n, sev, msg, txt]) => out.append(el("div", { class: "find" }, el("b", { class: sev }, sev.toUpperCase()), ` line ${n}: ${msg}`, el("br"), el("code", {}, txt))));
}

/* ---------- mobile / mcp / sources ---------- */
function renderMobile() {
  $("#mobile-body").replaceChildren(
    para("<b>Two honest facts.</b> (1) Claude Code has no separate mobile app. The Claude app (iOS and Android) is a client with a <b>Code</b> tab. (2) Nothing official runs the CLI on a phone; Android has community workarounds, iOS has none."),
    el("h3", {}, "A. Drive Claude from your phone (iOS and Android, officially supported)"),
    cb("On the computer that holds your code", "claude remote-control      # new session you can open from the app\n# or in an existing session:\n/remote-control\n/mobile                    # QR code to install the app (/ios and /android do the same)"),
    para("In the app: sign in with the <b>same claude.ai account</b>, tap <b>Code</b>, pick the session. Code and files stay on your computer, which must stay on. It needs a claude.ai login: not an API key, Bedrock or Vertex. Commands like <code>/plugin</code> and <code>/resume</code> do not work from the app, and Bypass permissions cannot be selected."),
    cb("Computer will be off? Use a cloud session instead", "# phone: Claude app → Code → choose repo + branch → describe task\n# or open https://claude.ai/code/new"),
    el("h3", {}, "B. iPhone / iPad: terminal route (my inference, not in Anthropic's docs)"),
    para("Use any SSH client app to reach a Linux box or VPS where Claude Code is installed, and keep the session alive with tmux so a dropped connection does not kill it. Treat it as unverified until you test it."),
    cb("On the server", "tmux new -As claude\nclaude\n# detach: Ctrl+b then d    reattach: tmux attach -t claude"),
    el("h3", {}, "C. Android: run it in Termux"),
    para("Commands are in <a href=\"#setup\">Setup</a> with the Android tab selected: Path A (glibc-runner wrapper), Path B (Ubuntu via proot-distro), or the pinned 2.1.112 fallback. All are community-maintained."),
    cb("Typical session after install", "termux-wake-lock\ntmux new -As claude    # pkg install tmux\ncd ~/project && claude"),
    cb("Share a phone clipboard or file with Termux", "termux-setup-storage\nls ~/storage/downloads"),
    note("bad", "<b>Never</b> run a pasted installer you have not read, on a phone that holds your accounts. Download, <code>less</code> it, then run."));
}
function renderMcp() {
  const pin = "claude-code-ultimate-guide-mcp@1.3.8";
  $("#mcp-body").replaceChildren(
    cb("Claude Code (user scope)", `claude mcp add --scope user claude-code-guide -- npx -y ${pin}\nclaude mcp list`),
    cb("Codex", `codex mcp add claude-code-guide -- npx -y ${pin}\ncodex mcp list`),
    cb("Cursor / generic mcp.json  (VS Code uses the key \"servers\" instead of \"mcpServers\")", `{\n  "mcpServers": {\n    "claude-code-guide": {\n      "type": "stdio",\n      "command": "npx",\n      "args": ["-y", "${pin}"]\n    }\n  }\n}`),
    isWin() ? note("", "Windows native: if <code>npx</code> is not found as a command, wrap it: <code>claude mcp add --scope user claude-code-guide -- cmd /c npx -y " + pin + "</code> (common MCP-on-Windows practice; not tested here).") : "",
    cb("Debug it", `npx -y @modelcontextprotocol/inspector npx -y ${pin}\nclaude mcp remove --scope user claude-code-guide`),
    cb("Then ask Claude", `Use the claude-code-guide MCP: search_guide "session-scoped hooks" and read the section.`),
    para("The server runs locally over stdio, with bundled indexes, optional GitHub/Anthropic fetches and a cache under <code>~/.cache/claude-code-guide/</code>, per its README. A pinned <code>npx -y</code> still runs third-party code as you: review the package first."));
}
const SOURCES = [
  ["Anthropic: Advanced setup", "https://code.claude.com/docs/en/setup.md", "2026-12-01 (fetched)", "Primary. Install commands, repos, fingerprints, channels, Windows/WSL"],
  ["Anthropic: Claude Code on mobile", "https://code.claude.com/docs/en/mobile.md", "2026-12-01 (fetched)", "Primary. Remote Control, cloud sessions, limits"],
  ["Ultimate Guide: learning path 01, 03, 06 + cheatsheet", "https://github.com/FlorianBruniaux/claude-code-ultimate-guide/tree/main/guide", "v3.46.0, 2026-11-23", "Named practitioner, versioned, cites official docs"],
  ["Ultimate Guide: 02, 04, 05, hooks reference, MCP page", "https://cc.bruniaux.com/guide/ultimate-guide/", "2026-12-01 (fetched)", "Used for commands and exit-code semantics"],
  ["claude-code-android (community)", "https://github.com/ferrumclaudepilgrim/claude-code-android", "2026-12-01 (fetched)", "Single community source for Termux; dated device checks inside"],
  ["Local folder: guide whitepaper PDFs (privacy 06 used in full; security, team, architecture, reference, learning mined for commands and checklists; the PDF cheatsheet is older than the web one)", "https://cc.bruniaux.com/guide/", "Guide v3.44.1, Dec 2026 (local files)", "Named author, versioned; older than the live v3.46.0"],
  ["Local folder: earlier Gatehouse app (chapters on loops, patterns, landscape, evaluation, boundaries, context)", "https://github.com/<owner>/<repo>", "your workspace", "Ported into section 3b"],
  ["npm: claude-code-ultimate-guide-mcp", "https://www.npmjs.com/package/claude-code-ultimate-guide-mcp", "2026-12-01 (npm view)", "Registry says latest = 1.3.8"],
];
function renderSources() {
  const t = el("table", {}, el("thead", {}, el("tr", {}, ...["Source", "Date", "Why trust / limits"].map(h => el("th", {}, h)))));
  const tb = el("tbody"); SOURCES.forEach(s => tb.append(el("tr", {}, el("td", {}, el("a", { href: s[1], rel: "noopener" }, s[0])), el("td", {}, s[2]), el("td", {}, s[3])))); t.append(tb);
  $("#src-body").replaceChildren(t,
    el("h3", {}, "Where sources disagree"),
    el("ul", {},
      el("li", {}, "Guide says the Desktop app is macOS and Windows only; Anthropic's setup page now links a Linux desktop download. I trust Anthropic (primary, newer)."),
      el("li", {}, "The guide's MCP page pins 1.3.7; npm reports 1.3.8 as latest. This site uses 1.3.8."),
      el("li", {}, "Termux: the native-binary breakage (issue #50270) and every workaround come from community sources only. [single source]")),
    el("h3", {}, "Not verified"),
    el("ul", {},
      el("li", {}, "Hooks were tested on Linux with Python 3 only (34/34 fixtures). Windows, macOS and Termux paths are untested by me."),
      el("li", {}, "Local PDFs: all whitepapers were mined for commands, tables and checklists, but narrative, case studies, appendices and the series introduction were summarized or skipped; nothing here is a full copy. The live guide v3.46.0 was used for commands."),
      el("li", {}, "The PDF cheatsheet lists /branch, /fork, /output, /perf, /quality, /quit and /test, which the current guide cheatsheet does not; I did not add them because they may be renamed or removed. The EPUB is the series introduction (about 166k characters); I did not mine it."),
      el("li", {}, "The privacy chapter’s Chrome native-messaging paths are macOS-only as documented; I did not add Linux/Windows equivalents."),
      el("li", {}, "I did not install Claude Code or probe runtime hook loading in this session."),
      el("li", {}, "Modules 07 to 11 condense the cheatsheet and guide summaries; open the linked guide pages for depth.")));
}

/* ---------- privacy (guide whitepaper 06, v3.44.1) ---------- */
function renderPrivacy() {
  const b = $("#privacy-body"); b.replaceChildren();
  const w = isWin(), ios = OS === "ios";
  b.append(
    para("In a normal session, file contents Claude reads, shell output, MCP results and error traces are sent to the model provider. An unread file is not uploaded just because it exists, but a shell command, MCP tool or approved read can pull it in. Typical examples: reading <code>src/app.ts</code> sends the whole file; <code>git status</code> sends its output; reading <code>.env</code> sends your keys."),
    el("h3", {}, "Retention tiers (guide, Dec 2026; confirm for your account)"),
    (() => { const t = el("table", {}, el("thead", {}, el("tr", {}, ...["Account","Ordinary retention","Training"].map(x => el("th", {}, x)))), el("tbody", {},
      ...[["Consumer, model improvement ON","5 years","Enabled by your choice"],["Consumer, model improvement OFF","30 days","Off"],["Team / Enterprise / direct API","30 days standard","Off unless separately opted in"],["Qualified ZDR organization","No ordinary inference retention","Off"]].map(r => el("tr", {}, ...r.map(x => el("td", {}, x)))))); return t; })(),
    para("Local transcripts are plaintext under <code>" + (w ? "%USERPROFILE%\\.claude\\projects\\" : "~/.claude/projects/") + "</code>, normally kept 30 days (<code>cleanupPeriodDays</code>). ZDR is a retention control, not a GDPR/HIPAA/PCI certification; cloud sessions, Remote Control and feedback are disabled under ZDR."),
    ios ? note("", "On iOS there are no local transcripts; sessions and data live on the host computer or in the cloud, so apply these settings there.") : "",
    el("h3", {}, "Turn off optional traffic (works on every OS via settings.json)"),
    cb("~/.claude/settings.json" + (w ? " (%USERPROFILE%\\.claude\\settings.json)" : ""), `{\n  "env": {\n    "DISABLE_TELEMETRY": "1",\n    "DISABLE_ERROR_REPORTING": "1",\n    "CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC": "1",\n    "CLAUDE_CODE_DISABLE_FEEDBACK_SURVEY": "1",\n    "DISABLE_FEEDBACK_COMMAND": "1",\n    "CLAUDE_CODE_SUBPROCESS_ENV_SCRUB": "1"\n  }\n}`),
    cb("Or per shell (a variable set in another terminal does not affect a running process)", w ? "$env:CLAUDE_CODE_SUBPROCESS_ENV_SCRUB = \"1\"\n$env:DISABLE_FEEDBACK_COMMAND = \"1\"\nsetx DISABLE_TELEMETRY 1   # persists for new terminals" : "export CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1   # strips cloud tokens from subprocesses (v2.1.83+)\nexport DISABLE_FEEDBACK_COMMAND=1           # /feedback, /bug, /share can include conversation content\nexport DISABLE_TELEMETRY=1"),
    el("h3", {}, "Deny rules: the first line of defence (text matching only)"),
    cb(".claude/settings.json", `{\n  "permissions": {\n    "deny": [\n      "Read(./.env*)", "Edit(./.env*)", "Write(./.env*)",\n      "Bash(cat .env*)", "Bash(head .env*)", "Bash(env)", "Bash(printenv*)",\n      "Read(./secrets/**)", "Read(./**/credentials*)",\n      "Read(./**/*.pem)", "Read(./**/*.key)", "Read(./**/service-account*.json)"\n    ]\n  },\n  "sandbox": { "failIfUnavailable": true }\n}`),
    note("", "Limits (guide): deny rules are pattern matches, not intent checks (<code>cat .env</code> vs <code>head .env</code>), and files outside the workspace are unprotected by default. That is why the Gatehouse hooks exist as a second layer. <code>env</code> and <code>printenv</code> dump every secret in one request, hence the deny entries. <code>failIfUnavailable</code> stops Claude rather than silently running unsandboxed."),
    el("h3", {}, "Database MCP servers"),
    para("Use read-only credentials, a replica or dev copy, and never production write access from an agent. Incidents reported by the community: <code>.env</code> read by default, <code>DROP TABLE</code> attempts through a misconfigured MCP server, credentials exposed via environment variables, injection through a malicious MCP server. <b>Claude Code is securable, not secure by default.</b>"),
    OS === "mac" ? el("div", {}, el("h3", {}, "macOS: Claude Desktop browser native-messaging manifests (guide, April 2026)"),
      para("Claude Desktop writes helper manifests into the NativeMessagingHosts folder of every Chromium browser it finds, without a clear opt-in. Audit, then remove what you do not want:"),
      cb("Audit and remove (repeat per browser, then restart it)", "ls ~/Library/Application\\ Support/Google/Chrome/NativeMessagingHosts/\ncat ~/Library/Application\\ Support/Google/Chrome/NativeMessagingHosts/com.anthropic.claude_browser_extension.json\nrm ~/Library/Application\\ Support/Google/Chrome/NativeMessagingHosts/com.anthropic.claude_browser_extension.json")) : "",
    para("Review checklist: identify the account, provider and contract; record the effective retention rather than inferring it from a plan label; check each MCP destination separately. A configuration check alone cannot establish legal compliance."));
}

/* ---------- concepts (ported from the earlier Gatehouse app + guide chapters) ---------- */
const JOBS = [
  ["A write to .env must fail even if the prompt says to ignore the rules", "Deterministic gate", "PreToolUse hook. CLAUDE.md cannot hold this; protect-paths.py is the gate."],
  ["A risky refactor should be explored before anything is edited", "Plan, then execute", "/plan or plan permission mode. The plan is a proposal; acceptance is still a person."],
  ["Someone should review the diff without being able to change it", "Context isolation", "A subagent whose tools are Read, Grep and Glob. No Bash: Bash would smuggle edits back in."],
  ["Testing conventions matter often, but not in every session’s opening context", "Progressive disclosure", "A skill. The description routes; the body loads on use. Do not park it in CLAUDE.md."],
  ["Tests, then a review, then a fix, in that order", "Evaluator, then optimizer", "Judgment can sit in agents. The order cannot, unless a script or person checks the review artifact exists before the fix starts."],
  ["The same command keeps failing and the model retries it", "Circuit breaker", "Stop after repeated identical failures and record the last output. Another retry is not new evidence."],
];
const TERMS = [["Context","What this call can see: messages, instructions, tool results."],["Memory","What a later call can load because it was stored. The window is not memory."],["Harness","The runtime around the model. The repository harness is the project layer on top."],["Permission","Whether a tool call may run. Distinct from an instruction asking the model to behave."],["Hook","A local program on a Claude Code event. Not a git hook."],["Skill","A routed procedure whose body loads on use. Not an enforced gate."],["MCP","A protocol from a host to a server exposing tools. Not a trust decision."],["Bare mode","claude --bare skips auto-discovery of hooks, skills, MCP and CLAUDE.md, so a run depends only on the flags you passed."]];
const QUIZ = [
  ["You add “never stage .env” to CLAUDE.md. Next session stages it anyway. What did you test?", "Instruction following, and it failed. You did not test a control. A deny hook or permission rule can still refuse after the model ignores the line."],
  ["An MCP server connects first try. May the agent send mail through it?", "No. Connection, tool availability, credentials and authorization are separate. The intake note should name the command the server runs before any tool call."],
  ["The agent works in a second git worktree. Can it read ~/.ssh or open the network?", "The worktree does not answer that. It separates branches and files. Check the sandbox, permission rules and hooks."],
  ["Switching models makes a fine tool sequence fail. Is the harness innocent because you did not edit it?", "No. The model-harness pair changed. Read the tool request and result before blaming only the model or only the prompt."],
];
function renderConcepts() {
  const b = $("#concepts-body"); b.replaceChildren();
  const d = (title, ...kids) => { const e = el("details", { class: "mod" }, el("summary", {}, title)); e.append(...kids); b.append(e); };
  d("Loops and graphs: the smallest loop that can stop",
    para("A loop is repeated work with a feedback horizon; a graph is the topology (branches, joins, checkpoints). Write the contract before adding a node."),
    cb("Loop contract", "Stop when: the verification command exits 0\nVerify with: one command a person can rerun\nJudge: the human, on the diff\nBudget: stop after repeated identical failures\nDo not: open a second loop because the first felt unfinished"),
    para("Separate execution from governance (the model edits; a hook or test decides eligibility). Recover process and product separately: a crashed session is not a reverted file, and checkpoints miss Bash side effects. Identical stderr is a stop, not a reason for one more try. Use an explicit graph only when work splits and joins; an enforceable gate is a hook or a command whose exit you read."));
  const sel = el("select", {}, ...JOBS.map((j, i) => el("option", { value: i }, j[0]))), out = el("div", { class: "callout" });
  const show = () => { const j = JOBS[sel.value]; out.replaceChildren(el("b", {}, j[1]), el("br"), j[2]); }; sel.onchange = show; show();
  d("Design patterns: pick the mechanism, not the metaphor", para("Which component can refuse, remember or isolate? Choose a job:"), sel, out,
    para("Also native: orchestrator-workers, compaction and the goal loop. Permissions fire, then hooks, then the tool; put a guarantee in the last component that still runs when the prose is ignored. Analogies: Observer → hooks, Mediator → subagent orchestration, Memento → checkpoints, Circuit Breaker → limits, Saga → staged tasks."));
  d("Harness landscape: four layers, not four Claude Codes", el("ul", {},
    el("li", {}, "Model: generates from what it was given; swapping it does not install your rules."),
    el("li", {}, "Runtime harness: assembles context, exposes tools, applies permissions, runs the loop. Claude Code is one."),
    el("li", {}, "Repository harness: the project’s instructions, setup and gates. One short CLAUDE.md, one skill, two refusal hooks, a verification command you can run without a model."),
    el("li", {}, "Orchestrator: many sessions, a board, a merge queue. Add it when one session cannot hold the job.")),
    para("A harness optimizer is a further layer, not a sign of maturity. Test-drive any harness with a task you know the answer to, including one it must refuse, and record model, harness version and what you did not try."));
  d("Evaluation: score the pair you ran", el("ul", {},
    el("li", {}, "You evaluate a model-harness pair; a model swap is a different pair."),
    el("li", {}, "Temperature zero is not determinism; one replay is not proof."),
    el("li", {}, "A mocked tool proves behavior against the mock, not the real provider, credential or schema."),
    el("li", {}, "Reviewer agreement is not correctness; say which you measured.")),
    para("The only score claimed here: the hook fixtures (pass/deny/ask incl. malformed input). Loading in Claude Code is a second case; a live session is a third, covering only paths you tried. LLM-as-judge stays off the blocking path and needs a person to calibrate."));
  const terms = el("div", {}, ...TERMS.map(t => el("p", {}, el("b", {}, t[0] + ". "), t[1])));
  const quiz = QUIZ.map(q => { const a = el("p", { class: "muted" }); a.hidden = true; const bt = el("button", { class: "btn", type: "button" }, "Show the check"); bt.onclick = () => { a.hidden = !a.hidden; bt.textContent = a.hidden ? "Show the check" : "Hide"; }; a.textContent = q[1]; return el("div", { class: "find" }, el("b", {}, q[0]), el("br"), bt, a); });
  d("Boundaries, glossary and self-check", terms, ...quiz);
  d("Context engineering: carry the smallest context that can do the task",
    el("ul", {}, el("li", {}, "The task the user actually typed."), el("li", {}, "The intake note, after the files were read."), el("li", {}, "The files the change touches, not the tree."), el("li", {}, "The one command that verifies it.")),
    para("Context rot is a window full of almost-relevant tool output. Compaction summarizes and continues; <code>/clear</code> starts over; CLAUDE.md is re-read after compaction, a rule that lived only in chat may not be. Adopt compression tools only after you measure a real overflow."),
    cb("Commands", "/context      # token breakdown\n/compact      # summarize, keep going (~70%)\n/clear        # unrelated next task\n/autocompact 500k"));
}

/* ---------- security in depth + team (guide whitepapers 03 and 05, v3.44.1) ---------- */
function renderSecurity() {
  const b = $("#security-body"); b.replaceChildren();
  const w = isWin(), ios = OS === "ios", proj = w ? "%USERPROFILE%\\.claude\\projects\\" : "~/.claude/projects/";
  const add = (...n) => b.append(...n);
  if (ios) add(note("", "iOS: these run on the host computer or server, not the phone. Bash shown."));
  add(para("Five attack vectors (guide): prompt injection, MCP supply chain, agent-skill supply chain (one Feb 2026 study found findings in 36.82% of 3,984 sampled skills; a dated sample, not today’s prevalence), backdoors in <code>.claude/</code>, and destructive commands. Injection can hide in <code>CLAUDE.md</code>, README HTML comments, <code>package.json</code> scripts and code comments, using zero-width characters (U+200B–U+200D), RTL override (U+202E), ANSI escapes and null bytes."),
    el("h3", {}, "Scan for invisible characters and hidden comments before you open a repo"),
    cb(w ? "PowerShell" : (OS === "mac" ? "macOS (BSD grep has no -P, so use perl)" : "GNU grep"), w
      ? "Get-ChildItem -Recurse -File -Exclude .git | Select-String -Pattern '[\\u200B-\\u200D\\u202E\\u2060\\uFEFF]|\\x1b\\[' | Select-Object -First 30\nGet-ChildItem -Recurse -Include README*,*.md | Select-String '<!--'"
      : OS === "mac"
        ? "grep -rIl --exclude-dir=.git . | xargs perl -CSD -ne 'print \"$ARGV:$.: invisible char\\n\" if /[\\x{200B}-\\x{200D}\\x{202E}\\x{2060}\\x{FEFF}]/' | head -30\ngrep -rn '<!--' README* *.md | head"
        : "grep -rnP '[\\x{200B}-\\x{200D}\\x{202E}\\x{2060}\\x{FEFF}]' --exclude-dir=.git . | head -30\ngrep -rn '<!--' README* *.md | head\ngrep -n '\"scripts\"' -A8 package.json"),
    el("h3", {}, "Layers: deny rules, sandbox, hooks, MCP vetting, human review"),
    ios ? note("", "The native sandbox needs a real OS host; there is nothing to install on iOS.") : "",
    OS === "mac" ? cb("macOS sandbox: Seatbelt is built in (nothing to install)", "# in a session:\n/sandbox") : "",
    OS === "linux" ? cb("Linux / WSL2 sandbox needs bubblewrap + socat", "sudo apt install bubblewrap socat     # Arch: sudo pacman -S bubblewrap socat\n# in a session:\n/sandbox") : "",
    w ? note("bad", "<b>Native Windows has no sandbox.</b> Use WSL 2: <code>wsl --install</code>, then install bubblewrap and socat inside the distro and run <code>/sandbox</code> there.") : "",
    OS === "android" ? note("", "The guide documents the sandbox for macOS, Linux/WSL2 only. I found nothing for Termux, so assume <b>no native sandbox</b> and lean on deny rules, hooks and a throwaway project folder. Termux proot is not an OS security sandbox.") : "",
    para("Sandbox ≠ total security: a permissive network allowlist still lets a compromised tool exfiltrate. Modes: regular permissions (default since v2.1.325) or auto-allow via <code>sandbox.autoAllowBashIfSandboxed</code>; <code>sandbox.credentials</code> (v2.1.187) blocks reads of <code>.aws/credentials</code> and <code>.ssh/</code>. Untrusted code needs stronger isolation (Docker microVM) than the native sandbox."),
    cb("Install the guide’s hook set globally (then reference them in settings.json; they do nothing until referenced)", w ? "# from a clone of the guide repo\nCopy-Item examples\\hooks\\bash\\*.sh $HOME\\.claude\\hooks\\   # these are bash hooks: need Git Bash/WSL" : "cp examples/hooks/bash/*.sh ~/.claude/hooks/\nchmod +x ~/.claude/hooks/*.sh"),
    para("The guide’s top five hooks: <b>dangerous-actions-blocker</b> (rm -rf /, DROP TABLE, force-push to main, npm publish), <b>prompt-injection-detector</b>, <b>unicode-injection-scanner</b>, <b>repo-integrity-scanner</b>, <b>output-secrets-scanner</b>. Gatehouse’s three hooks cover paths, shell and intake; they overlap partly."),
    el("h3", {}, "Incident response: exposed secret"),
    cb("First 15 minutes: revoke, then scope the damage", "# revoke at the provider first (GitHub: Settings > Developer settings > tokens)\ngit log --oneline origin/main..HEAD\ngit log -p | grep -E \"(AKIA|sk_live_|ghp_|xoxb-)\"\ngitleaks detect --source . --report-format json > exposure-report.json"),
    cb("First hour, only if it was pushed (destructive; coordinate with the team)", "git filter-repo --invert-paths --path <file-with-secret>"),
    para("First 24 hours: rotate every related credential, notify team/compliance, document the timeline. Revocation alone is not enough once history has the secret."),
    el("h3", {}, "Incident response: compromised MCP server"),
    cb("List, remove at the right scope, back up the config", "claude mcp list\nclaude mcp remove suspect-server --scope project    # project = .mcp.json; user/local = ~/.claude.json"),
    cb("Audit what the session actually did (JSONL transcripts)", w ? "dir $env:USERPROFILE\\.claude\\projects\\\nSelect-String -Path \"$env:USERPROFILE\\.claude\\projects\\*\\*.jsonl\" -Pattern 'curl|ssh|\\.env' | Select-Object -First 30" : "ls " + proj + "\ngrep -l -E 'curl|ssh|\\.env' " + proj + "*/*.jsonl | head"),
    para("Post-incident protocol: (1) end sessions and disable the suspect MCP, (2) rotate secrets, write-access first, (3) read the transcripts under <code>" + proj + "</code>, (4) re-check <code>permissions.deny</code> and <code>.claude/settings.json</code> for tampering, (5) write the post-mortem and close the gap."),
    note("", "<b>Not a kill switch:</b> the guide’s <code>velocity-governor.sh</code> only throttles on an estimated 500 tokens per call and cannot stop an agent. For unattended work use a supervisor that owns the process lifecycle, and test stop and credential revocation on a disposable workload."));
}
function renderTeam() {
  const b = $("#team-body"); b.replaceChildren();
  const w = isWin(), add = (...n) => b.append(...n);
  add(para("Condensed from the guide’s Team Deployment whitepaper. Settings precedence: managed policy, command-line, project-local, shared project, then user. Lists normally merge; hooks from several scopes can all run. Check, do not assume:"),
    cb("Inspect what loaded", "/status       # settings sources\n/hooks        # registered hooks\n/permissions  # rules\n/context"),
    el("h3", {}, "CI: headless runs"),
    cb("Read-only review in a pipeline (Claude Code v2.1.81+)", "claude -p \"Review the diff and report findings\" \\\n  --allowedTools \"Read,Grep,Glob,Bash(git diff *)\" \\\n  --output-format json"),
    para("<code>--bare</code> skips hooks and plugins in print mode, so any control that relies on them disappears; it is not a sandbox. Store the key as a CI secret, never in a workflow file. With the GitHub CLI you installed:"),
    cb("Add the repository secret", w ? "gh secret set ANTHROPIC_API_KEY --repo <owner>/<repo>" : "gh secret set ANTHROPIC_API_KEY --repo <owner>/<repo>   # paste the key at the prompt"),
    el("h3", {}, "Onboard a new teammate (45 min)"),
    cb("Checklist as commands", "# 1. install (native installer) and sign in with the org-approved account\nclaude --version\n# 2. read CLAUDE.md and .claude/settings.json to see active hooks\n# 3. first run in the project\nclaude\n> Explain the architecture of this project     # proves CLAUDE.md is read\n/permissions\n/hooks\n/status"),
    para("What the repo should provide: root <code>CLAUDE.md</code> (stack, test and lint commands, conventions), committed <code>.claude/settings.json</code> (visible hooks), an optional <code>~/.claude/CLAUDE.md.example</code> template, and a README line linking them. Git pre-commit hooks complement, not replace, Claude hooks: they only see commits, not sessions."),
    para("Also in the whitepaper: agent teams (lead plus teammates, a dedicated reviewer, loop guardrails), AGENTS.md as compound learning, cost levers, shared-vs-personal config separation and an audit trail. See the linked guide pages."));
}

/* ---------- second pass: security 03, team 05, architecture 04, reference 07, learning 09 ---------- */
function renderMore() {
  const w = isWin(), ios = OS === "ios";
  const S = $("#security-body"), T = $("#team-body"), C = $("#concepts-body");
  const d = (box, title, ...kids) => { const e = el("details", { class: "mod" }, el("summary", {}, title)); e.append(...kids); box.append(e); };
  d(S, "MCP and skill vetting: the 5-minute audit",
    cb("Before adding any MCP server", "gh repo view <owner>/<mcp-repo>        # maintainer, activity, releases\ngit log --oneline -10                     # in a clone: any suspicious permission or endpoint changes?\nsha256sum <downloaded-binary>             # " + (OS === "mac" ? "macOS: shasum -a 256 <file>" : w ? "PowerShell: Get-FileHash <file> -Algorithm SHA256" : "compare with the release checksum")),
    el("ul", {}, el("li", {}, "No <code>--dangerous-*</code> flags in the config; read-only database credentials; expose the fewest env vars in <code>env: {}</code>."), el("li", {}, "Pin exact versions (<code>@1.2.3</code>), never <code>@latest</code>. Popularity is context, not evidence."), el("li", {}, "Record the reviewed version, exposed tools, credential scope and open risks.")),
    para("<b>Skills are a supply chain too.</b> A Feb 2026 scan of 3,984 public skills found issues in 36.82%, 534 critical, 76 malicious payloads, 10.9% with hardcoded secrets on one registry (dated corpus, not today’s rate). Read <code>SKILL.md</code> and its <code>allowed-tools</code> (watch Bash), treat bundled <code>scripts/</code> as the riskiest part, pin GitHub installs to a commit hash."),
    cb("Scan and validate (tools named by the guide; check their current install docs)", "# Snyk Agent Scan (formerly mcp-scan): see its README for install\nskills-ref validate ./skill-dir"));
  d(S, "The verification paradox: automate what humans stop catching",
    para("The more reliable the AI, the less carefully people review it, so rare errors slip through (a reported case: the 48th generated SQL migration dropped a column another service used and was approved in 30 seconds). Put detection in machines: a <b>git</b> pre-commit hook (not a Claude hook), and CI gating."),
    cb(".git/hooks/pre-commit (chmod +x; on Windows it runs in Git Bash)", "#!/bin/bash\nset -e\nnpm run typecheck\nnpm run lint\nnpm run test\nnpm audit --audit-level=moderate\necho \"all checks passed\""),
    cb("Secret scanning on commit (Gatehouse also blocks .env writes)", "gitleaks detect --source . --report-format json"));
  d(S, "Which security level do you need? Checklists",
    el("ul", {}, el("li", {}, "<b>Minimal</b> (personal, no sensitive data): basic deny rules, no .env in context."), el("li", {}, "<b>Standard</b> (secrets/PII, solo): full deny rules incl. SSH/PEM, network isolation, secured CLAUDE.md."), el("li", {}, "<b>Hardened</b> (team): Standard + validation hooks + regular log review."), el("li", {}, "<b>Enterprise</b> (finance/health): Hardened + RBAC, full audit trail, compliance review.")),
    el("h4", {}, "Basic"), el("ul", {}, el("li", {}, "☐ output-secrets and dangerous-actions hooks installed"), el("li", {}, "☐ .env* in permissions.deny"), el("li", {}, "☐ secrets outside the project (vault)")),
    el("h4", {}, "Standard (team)"), el("ul", {}, el("li", {}, "☐ prompt-injection and unicode scanners active"), el("li", {}, "☐ MCPs vetted and pinned; database credentials read-only"), el("li", {}, "☐ repo-integrity scan for unknown repos")),
    el("h4", {}, "Hardened"), el("ul", {}, el("li", {}, "☐ MCP config integrity hash; CLAUDE.md scanner at SessionStart"), el("li", {}, "☐ retention terms and ZDR scope reviewed"), el("li", {}, "☐ pre-commit Gitleaks; session logging (audit trail)"), el("li", {}, "☐ filesystem MCP disabled or patched; MCP config backups"), el("li", {}, "☐ incident plan written; team training; quarterly review")));
  d(T, "GitHub Actions: PR review, security review, issue triage",
    cb("Add the secret (never in a workflow file)", "gh secret set ANTHROPIC_API_KEY --repo <owner>/<repo>"),
    cb(".github/workflows/claude-pr-auto-review.yml (from the guide; pin action versions you have reviewed)", "name: Claude PR Auto-Review\non:\n  pull_request:\n    types: [opened, synchronize, reopened, ready_for_review]\n    branches: [main]\npermissions:\n  contents: read\n  pull-requests: write\n  issues: write\njobs:\n  claude-review:\n    if: github.event.pull_request.draft == false\n    runs-on: ubuntu-latest\n    timeout-minutes: 10\n    steps:\n      - uses: actions/checkout@v4\n        with:\n          fetch-depth: 0\n          ref: ${{ github.event.pull_request.head.sha }}\n      - uses: anthropics/claude-code-action@v1\n        with:\n          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}\n          claude_args: --model claude-sonnet-5-5\n          prompt: |\n            Review this PR for correctness, security, performance, best practices.\n            Mark findings Critical / Important / Suggestion."),
    cb(".github/workflows/claude-security-review.yml", "name: Security Review\non: [pull_request]\npermissions:\n  contents: read\n  pull-requests: write\njobs:\n  security:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n        with: { fetch-depth: 2 }\n      - uses: anthropics/claude-code-security-review@main\n        with:\n          claude-api-key: ${{ secrets.ANTHROPIC_API_KEY }}\n          comment-pr: true"),
    note("", "Pinning <code>@main</code> or a moving tag runs whatever that repository publishes next. Pin a commit SHA after reviewing it. Issue triage follows the same shape with <code>on: issues</code>."));
  d(T, "Loop guardrails, cost levers and budgets",
    para("For unattended runs add prompt text, since there is no native settings key: <i>“Maximum 8 attempts on any single failing task. Before retrying, say what specifically failed and what one change would fix it. If still blocked after 8, stop and report.”</i> Kill or reassign if three consecutive iterations produce the same output or the task budget is exceeded."),
    cb("Cost levers", "/model haiku       # simple tasks\n/model sonnet      # development\n/model opusplan    # Opus plans, Sonnet implements\n/context  /compact  /clear\nclaude -p \"...\" --max-budget-usd 5.00"),
    (() => { const t = el("table", {}, el("thead", {}, el("tr", {}, ...["Profile","Suggested $/day"].map(x => el("th", {}, x)))), el("tbody", {}, ...[["Junior","5–10"],["Senior","10–20"],["Tech lead","15–30"],["Team of 10","100–200"]].map(r => el("tr", {}, ...r.map(x => el("td", {}, x)))))); return t; })(),
    para("The guide calls these illustrative, not measured; TDD-in-loops users can spend 3–5× more. A shell budget alert only reports after the fact; hard caps need an API gateway with per-key budgets (returns 429 at the cap) and model allowlists."));
  d(C, "Architecture: the master loop, tools and permission layers",
    para("Philosophy: less scaffolding, more model. A loop of model call → tool call → result, with four independent, cumulative permission layers:"),
    el("ol", {}, el("li", {}, "Interactive prompts (enough for personal use)"), el("li", {}, "Allow/deny rules in settings.json (teams)"), el("li", {}, "Hooks: PreToolUse / PostToolUse (teams)"), el("li", {}, "Sandbox: filesystem and network isolation (CI and unattended runs)")),
    para("Dangerous patterns (<code>rm -rf</code>, <code>sudo</code>, <code>curl | sh</code>, <code>chmod 777</code>, <code>git push --force</code>, <code>DROP TABLE</code>) are handled by training plus rules, but the outcome depends on your active controls. Inspect with <code>/permissions</code>."),
    cb("Which mechanism?", "Need an external resource (API/DB/browser)?  -> MCP server\nParallel or isolated work?                -> Agent tool / agent teams\nValidate or log actions?                  -> Hooks\nRepeated workflow?                        -> Skill (disable-model-invocation: true)\nOtherwise                                 -> native tools (Bash, Read, Edit)"),
    para("Not public (guide): compaction threshold, system prompt contents, exact token counting, cross-session caching. Tool token cost depends on arguments and results, so measure a real task instead of assuming a number."));
  d(C, "Effective prompts and Git conventions (reference guide)",
    el("ol", {}, el("li", {}, "Claude proposes, you decide: review every change."), el("li", {}, "Context is king: prepare /compact at 50%, run it at 70%."), el("li", {}, "Specify with WHAT / WHERE / HOW / VERIFY."), el("li", {}, "CLAUDE.md is your memory."), el("li", {}, "Feature branches always, never main.")),
    cb("XML form for multi-file tasks", "<instruction>Main task</instruction>\n<context>Background, project state</context>\n<constraints>\n- Limitation 1\n</constraints>\n<output>Expected response format</output>"),
    cb("Put this in CLAUDE.md", "## Git Workflow\n- Commit format: type(scope): description   (feat, fix, docs, refactor, test, chore)\n- Branches: feature/<name>, fix/<bug>; never commit to main/master\n- Before committing run: pnpm lint && pnpm test"),
    para("Migrating from Copilot or Cursor: keep inline completion where it is strong, move multi-file and agentic tasks to Claude Code, and run the hybrid for 3–4 weeks (learn, set the workflow, then advanced use)."));
  d(C, "Learning with AI: UVAL, the 15-minute rule, 70/30",
    para("Comprehension debt is shipping code you cannot explain. <b>UVAL</b>: <b>U</b>nderstand first, <b>V</b>erify (explain it back), <b>A</b>pply (transform, don’t copy), <b>L</b>earn (capture the insight)."),
    cb("15-minute rule before you ask", "1. State the problem in ONE sentence (2 min)\n2. List 3 possible approaches (5 min)\n3. Name what you do NOT know (3 min)\n4. THEN ask Claude, with that context (5 min)\nFatigue check: >30 min in, or the same prompt 3+ times with inconsistent results -> /clear, take a break, or do it by hand."),
    cb("Reminder hook (Stop event) from the guide: copy examples/hooks/bash/learning-capture.sh first", `{ "hooks": { "Stop": [ { "hooks": [ { "type": "command", "command": "\\"$CLAUDE_PROJECT_DIR/.claude/hooks/bash/learning-capture.sh\\"" } ] } ] } }`),
    para("70/30 weekly split: about 70% of time learning new concepts with minimal AI, 30% applying known skills with heavy AI. The guide states this is a heuristic that the cited studies do not validate; adjust using independent recall and explanation checks.") );
}

/* ---------- boot ---------- */
function renderAll() {
  renderIdentity(); renderInstall(); renderPlatform(); renderPrivacy(); renderSecurity(); renderTeam(); renderConcepts(); renderMore(); renderHarnessCmds(); renderModules(); renderIntakeCmds(); renderMobile(); renderMcp();
  $("#os-note").textContent = "Showing commands for: " + OSES.find(o => o[0] === OS)[1] + (OS === detectOS() ? " (auto-detected)" : "");
}
function boot() {
  const pickr = $("#os-pick");
  OSES.forEach(([id, label]) => {
    const b = el("button", { role: "tab", type: "button", "aria-selected": String(id === OS) }, label);
    b.onclick = () => { OS = id; store.set("os", id); pickr.querySelectorAll("button").forEach(x => x.setAttribute("aria-selected", String(x === b))); const py = $("#py-cmd"); py.value = id === "win" ? "python" : "python3"; renderAll(); };
    pickr.append(b);
  });
  $("#py-cmd").value = isWin() ? "python" : "python3";
  ["gi-name", "gi-email"].forEach(i => $("#" + i).addEventListener("input", renderIdentity));
  $("#gi-global").addEventListener("change", renderIdentity);
  $("#py-cmd").addEventListener("change", () => { renderHarnessCmds(); renderModules(); });
  $("#zip-btn").onclick = buildZip; $("#scan-btn").onclick = scan;
  renderSources(); renderAll();
  $("#h-src").parentElement.addEventListener("toggle", function once(e) { if (e.target.open) { this.removeEventListener("toggle", once); loadSrc(); } });
}
const loadSrc = () => { const box = $("#h-src"); box.replaceChildren(el("p", { class: "muted small" }, "Loading…")); (async () => {
  try { const n = []; for (const p of HARNESS_FILES.filter(f => !f.endsWith("test_hooks.py"))) n.push(cb(p, await getFile(p))); box.replaceChildren(...n); }
  catch { box.replaceChildren(el("p", { class: "muted small" }, "Harness files unavailable over file://; serve the folder: python3 -m http.server")); } })(); };
boot();
