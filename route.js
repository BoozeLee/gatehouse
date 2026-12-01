"use strict";
/* Gatehouse guided route. No framework; the only fetches are its own harness files. */
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) k === "class" ? (e.className = v) : typeof v === "function" ? (e[k] = v) : e.setAttribute(k, v);
  kids.flat().forEach(k => e.append(k && k.nodeType ? k : document.createTextNode(k ?? "")));
  return e;
};
const html = (tag, attrs, s) => { const e = el(tag, attrs); e.innerHTML = s; return e; };
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } },
};

const DEVICES = [
  ["win", "Windows", "Windows 10 or 11"],
  ["mac", "Mac", "macOS 13 or newer"],
  ["linux", "Linux", "Ubuntu, Debian, Fedora, Arch…"],
  ["android", "Android phone", "Runs inside the Termux app (community method)"],
  ["ios", "iPhone or iPad", "Controls Claude on the web or on your computer"],
];
const detect = () => { const u = navigator.userAgent; return /Android/i.test(u) ? "android" : /iPhone|iPad|iPod/i.test(u) ? "ios" : /Windows/i.test(u) ? "win" : /Mac/i.test(u) ? "mac" : "linux"; };

let S = Object.assign({ os: null, i: 0, done: {} }, store.get("gh-route") || {});
const save = () => store.set("gh-route", S);
const isWin = () => S.os === "win";
const py = () => (isWin() ? "python" : "python3");

function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 1500); }

/* ---------- building blocks ---------- */
function cmd(label, text, opts = {}) {
  const pre = el("pre"); pre.textContent = text;
  const btn = el("button", { type: "button", class: "cmd__copy" }, "Copy command");
  btn.onclick = async () => {
    try { await navigator.clipboard.writeText(text); toast("Copied. Paste it in your terminal."); }
    catch { const r = document.createRange(); r.selectNodeContents(pre); getSelection().removeAllRanges(); getSelection().addRange(r); toast("Selected. Press Ctrl+C to copy."); }
  };
  const box = el("div", { class: "cmd__box" }, pre, btn);
  const wrap = el("div", { class: "cmd" }, label ? el("p", { class: "cmd__label" }, label) : "", box);
  if (opts.expect) wrap.append(html("p", { class: "expect" }, "<b>You should see:</b> " + opts.expect));
  return wrap;
}
const p = s => html("p", { class: "plain" }, s);
const warn = s => html("div", { class: "warn" }, s);
const expect = s => html("p", { class: "expect" }, "<b>You should see:</b> " + s);
const fix = (q, a) => { const d = el("details", { class: "fix" }, el("summary", {}, q)); d.append(html("p", {}, a)); return d; };

/* ---------- the route ---------- */
function steps() {
  const os = S.os, w = isWin(), a = os === "android";
  if (os === "ios") return iosSteps();
  const open = { win: "Press the Windows key, type <code>PowerShell</code>, then press Enter. A window opens with a prompt that starts with <code>PS</code>. Use PowerShell, not “Command Prompt”.",
    mac: "Press Command and Space, type <code>Terminal</code>, then press Enter.",
    linux: "Press Ctrl+Alt+T on most desktops, or search your apps for <b>Terminal</b>.",
    android: "Install <b>Termux</b> from <a href=\"https://f-droid.org/en/packages/com.termux/\">F-Droid</a> or Termux’s GitHub releases, not the Play Store, then open it. Don’t mix sources for Termux and its add-ons." }[os];
  const folder = w ? "mkdir $HOME\\practice\ncd $HOME\\practice" : "mkdir -p ~/practice\ncd ~/practice";
  const list = [];

  list.push({ id: "terminal", name: "Open a terminal", title: "Open a terminal", lede: "A terminal is a window where you type commands instead of clicking. Claude Code runs inside one.",
    body: () => [html("p", { class: "plain" }, open),
      a ? warn("<b>Android is the advanced route.</b> Anthropic has no Android build, so this uses a community method that can break between versions. If you only want Claude on your phone, pick iPhone or iPad on the first screen: that route works on Android phones too.") : "",
      a ? cmd("Check your phone’s processor first", "uname -m", { expect: "<code>aarch64</code>. Anything else will not work." }) : "",
      p("Keep this window open. Every step below happens in it.")],
    fixes: [[a ? "I can’t find Termux" : w ? "I can’t find PowerShell" : "I can’t find Terminal", a ? "Look in your app list after installing from F-Droid. If the install was blocked, read the warning, don’t turn off protection for all apps, and re-download from F-Droid or Termux’s GitHub releases." : w ? "Open the Start menu and type <code>PowerShell</code>. On a work computer, installing software may need your IT team’s approval." : S.os === "mac" ? "Press Command and Space and type <code>Terminal</code>. On a work Mac, installing software may need your IT team’s approval." : "Search your apps for <b>Terminal</b>, or press Ctrl+Alt+T. Some desktops name it Konsole, GNOME Terminal or Console."]] });

  list.push({ id: "install", name: "Install Claude Code", title: "Install Claude Code", lede: "One command downloads Anthropic’s installer and sets everything up. It shows no progress, so give it a minute.",
    body: () => [
      a ? cmd("Download the installer, read it, then run it", "curl -fsSL https://raw.githubusercontent.com/ferrumclaudepilgrim/claude-code-android/main/install.sh -o install.sh\nless install.sh\nbash install.sh", { expect: "Questions about packages, then the install finishing in 5 to 10 minutes. Press <code>q</code> to leave the reading view." })
        : cmd(w ? "Paste this into PowerShell" : "Paste this into your terminal", w ? "irm https://claude.ai/install.ps1 | iex" : "curl -fsSL https://claude.ai/install.sh | bash", { expect: "No progress bar. When the prompt comes back, it’s done." }),
      !a ? html("p", { class: "plain" }, "This is Anthropic’s own installer, the same line on their setup page. Prefer to read it first? " + (w ? "Run <code>iwr https://claude.ai/install.ps1 -OutFile install.ps1</code>, open the file, then <code>.\\install.ps1</code>." : "Run <code>curl -fsSL https://claude.ai/install.sh -o install.sh</code>, read it with <code>less install.sh</code>, then <code>bash install.sh</code>.")) : "",
      w ? p("Recommended: also install <b>Git for Windows</b> with <code>winget install Git.Git</code>. It lets Claude use a standard shell.") : "",
      S.os === "linux" ? p("Using Alpine Linux? Run <code>apk add bash curl</code> first.") : ""],
    fixes: w ? [["“irm is not recognized”", "You’re in Command Prompt. Close it and open <b>PowerShell</b> instead."], ["“The token ‘&&’ is not a valid statement separator”", "You pasted the Command Prompt line into PowerShell. Use the one shown above."], ["It fails with 403 or a syntax error", "Your network, VPN or region may be blocking the download. Try another network, or see Anthropic’s “Troubleshoot installation” page."]]
      : a ? [["It stops with an error", "Run <code>pkg upgrade -y</code> and try again. If the newest build won’t start on your phone (common on Android 8 to 10), the repo offers a pinned older version: <code>install-pinned.sh</code> from the same folder."]]
      : [["“syntax error near unexpected token &lt;” or 403", "The download was blocked or returned a web page. Check your network and VPN, then try again."], ...(S.os === "linux" ? [["“curl: command not found”", "Install curl with your package manager, for example <code>sudo apt install curl</code> or <code>sudo pacman -S curl</code>."]] : [])] });

  list.push({ id: "check", name: "Check it worked", title: "Check it worked", lede: "Close this terminal window, open a new one, and ask the computer which version of Claude it found.",
    body: () => [cmd("", "claude --version", { expect: "a version number like <code>2.1.211 (Claude Code)</code>." }), cmd("Then run the built-in health check", "claude doctor", { expect: "A report with no red warnings." })],
    fixes: [["“command not found” or “not recognized”", a ? "Close Termux fully and reopen it. If it still fails, run the install step again." : "The new program isn’t on your path yet. Close <b>every</b> terminal window, open a fresh one, and try again. If it still fails, run the install command again."]] });

  list.push({ id: "signin", name: "Sign in", title: "Sign in to your account", lede: "Claude Code needs a paid Claude account: Pro, Max, Ultra, Team or Enterprise, or an Anthropic Console account. The free plan doesn’t include it.",
    body: () => [cmd("", "claude", { expect: "A welcome screen, then a message that opens your web browser to sign in. Approve it, then return to the terminal." }),
      p("You may be asked to pick a color theme and to trust the folder. Say yes only for folders you made yourself."),
      a ? p("If no browser opens, copy the web address shown in Termux and open it by hand.") : "",
      p("Leave Claude for now: type <code>/exit</code> and press Enter.")],
    fixes: [["The browser says my plan doesn’t include Claude Code", "Upgrade at claude.com/pricing, or sign in with a Console account. You can check who you’re signed in as with <code>claude auth status</code>."], ["I want to sign out", "Run <code>claude auth logout</code>."]] });

  list.push({ id: "first", name: "Your first task", title: "Give it a first task", lede: "Practice in a new empty folder so nothing important is at risk.",
    body: () => [cmd("Make a practice folder and step into it", folder), cmd("Start Claude", "claude"),
      p("When the prompt appears, type this and press Enter:"), cmd("", "Create a file called hello.txt that says hello, then tell me what you did."),
      warn("<b>Claude asks before it changes anything.</b> Read the question. Choose yes only when it makes sense. Changed your mind? Press <code>Esc</code> twice to rewind."),
      expect("a question like “Create hello.txt?” with the file contents shown. After you accept, Claude confirms the file exists.")],
    fixes: [["Claude seems stuck", "Press <code>Ctrl+C</code> once to stop it, then try your request again with more detail."], ["I want to leave", "Type <code>/exit</code> and press Enter."]] });

  list.push({ id: "ask", name: "Ask better", title: "Ask in a way that works", lede: "Four short answers turn a vague wish into a request Claude can finish on the first try. This is the guide’s WHAT, WHERE, HOW, VERIFY formula.",
    body: () => [promptBuilder()], fixes: [["What if I don’t know the file name?", "Leave Where blank, or write “the project folder”. Claude can look around and show you what it finds first."]] });

  list.push({ id: "safety", name: "Turn on the safety net", title: "Turn on the safety net", lede: "Claude Code is not locked down by default. These three small programs stop it from touching your passwords and from running scripts it pulled off the internet.",
    body: () => safetyBody(a, w),
    fixes: [["“python is not recognized” or “python3: command not found”", w ? "Install Python with <code>winget install Python.Python.3.12</code>, then open a new PowerShell." : a ? "Run <code>pkg install python -y</code>." : S.os === "mac" ? "Run <code>xcode-select --install</code>, or <code>brew install python</code> if you use Homebrew." : "Install Python 3 with your package manager, for example <code>sudo apt install python3</code> or <code>sudo pacman -S python</code>."], ["The test says some fixtures failed", "Don’t use the harness until it’s fixed. Copy the output and ask Claude: “These hook tests fail. Explain why and fix them.”"], ["Claude wrote the .env file anyway", "The settings weren’t loaded. Start Claude from inside the folder that has <code>.claude/settings.json</code>, then run <code>/hooks</code> and look for three Gatehouse entries. Run <code>claude doctor</code> too. Your own deny rules can also change the message you see, which is fine."]] });

  list.push({ id: "git", name: "Save your work", optional: true, title: "Tell git who you are", lede: "Skip this if you don’t use git. If a save ever fails with “Author identity unknown”, git just needs a name and email.",
    body: () => [identityBuilder()], fixes: [["Which email should I use?", "Commit emails become public if you push to GitHub. GitHub offers a private address that looks like <code>ID+username@users.noreply.github.com</code> in its email settings."]] });

  list.push({ id: "card", name: "Pocket card", title: "Your pocket card", lede: "Everything you need day to day. Print it or screenshot it.",
    body: () => [pocketCard(), el("button", { type: "button", class: "btn", onclick: () => window.print() }, "Print this card")], fixes: [] });

  list.push({ id: "next", name: "Keep going", title: "Where to go next", lede: "You have a working, safer setup. Each link opens the full manual at the right section, with commands for your device.",
    body: () => [nextPaths()], fixes: [] });
  return list;
}

function iosSteps() {
  const L = [];
  L.push({ id: "app", name: "Get the app", title: "Get the Claude app", lede: "iPhone and iPad can’t run Claude Code themselves. The Claude app is a window onto Claude working in the cloud or on your computer.",
    body: () => [html("p", { class: "plain" }, "Install <a href=\"https://apps.apple.com/us/app/claude-by-anthropic/id6473753684\">Claude by Anthropic</a> from the App Store. On an iPad, it’s the same app."), p("You need a paid claude.ai account (Pro, Max, Ultra, Team or Enterprise). An API key or a Bedrock or Vertex login won’t work here.")], fixes: [["I don’t see a Code tab", "Your plan or organization may not include it. Check “availability by subscription plan” in Anthropic’s mobile docs, or ask your admin."]] });
  L.push({ id: "in", name: "Sign in", title: "Sign in", lede: "Use the same claude.ai account you use for Claude Code on a computer, and the same organization if you belong to one.", body: () => [p("Open the app, sign in, then tap <b>Code</b> at the bottom.")], fixes: [] });
  L.push({ id: "where", name: "Choose where Claude works", title: "Choose where Claude works", lede: "Two options. Pick the one that fits.",
    body: () => [html("div", {}, "<h3>Claude works in the cloud (your computer can be off)</h3><p class=\"plain\">Needs your code on GitHub. In the app, tap Code, choose a repository and branch, describe the task, and send it. Or open <code>claude.ai/code/new</code> on your phone.</p><h3>Claude works on your computer (you steer from your phone)</h3><p class=\"plain\">Needs Claude Code installed on that computer, which must stay on. Use the route for your computer first, then come back here.</p>"),
      el("button", { type: "button", class: "btn", onclick: () => { S.os = null; S.i = 0; save(); render(); } }, "Set up a computer first")], fixes: [["Which is easier?", "Cloud sessions need no installing, only GitHub. Controlling your own computer keeps files and tools local."]] });
  L.push({ id: "connect", name: "Connect your computer", title: "Connect your computer to your phone", lede: "Do this on the computer that has Claude Code.",
    body: () => [cmd("In the computer’s terminal, in your project folder", "claude remote-control", { expect: "A web address. Press the spacebar to show a QR code." }), p("Then, in the Claude app, tap <b>Code</b> and pick the session. Or scan the QR code."),
      cmd("Already inside Claude? Type this instead", "/remote-control"), cmd("Need the app on a new phone? Show a QR code", "/mobile")],
    fixes: [["The QR code opens the app but I don’t see my session", "Known iPhone bug. Open <code>claude.ai/code</code> in Safari instead. Your session appears in the list there."], ["It stopped working after a while", "Remote sessions expire after about 10 minutes offline, and the computer’s terminal must stay open. Run <code>/rc</code> again to reconnect."]] });
  L.push({ id: "safe", name: "Stay safe", title: "Stay safe", lede: "A few habits matter more than any setting.",
    body: () => [html("ul", {}, "<li>The session web address works like a password. Anyone with it can send commands while it’s active. Don’t share it or open it on shared computers.</li><li>You can approve or deny each action from your phone. Read before you tap approve.</li><li>You can’t choose Bypass permissions from the app, and some commands such as <code>/plugin</code> and <code>/resume</code> only work in a terminal.</li><li>Set up the safety net on the computer itself. Pick your computer’s system on the first screen.</li>")], fixes: [] });
  L.push({ id: "next", name: "Keep going", title: "Where to go next", lede: "Each link opens the full manual at the right section.", body: () => [nextPaths()], fixes: [] });
  return L;
}

/* ---------- pieces ---------- */
function promptBuilder() {
  const f = (id, label, ph, hint) => html("label", { class: "fld" }, `${label}<input id="pb-${id}" placeholder="${ph}"><small>${hint}</small>`);
  const out = el("div");
  const wrap = el("div", {}, f("what", "What do you want?", "Add input checks to the login form", "One clear result."), f("where", "Where?", "src/components/LoginForm.tsx", "Files or folders. Optional."), f("how", "Any rules?", "Use Zod, show errors under the field", "Tools, style, things to avoid."), f("verify", "How will we know it works?", "An empty email shows an error", "The check you’d do yourself."), out);
  const upd = () => { const v = id => $("#pb-" + id).value.trim(); const t = [`WHAT: ${v("what") || "<what you want>"}`, v("where") && `WHERE: ${v("where")}`, v("how") && `HOW: ${v("how")}`, `VERIFY: ${v("verify") || "<how we will know it works>"}`].filter(Boolean).join("\n"); out.replaceChildren(cmd("Your request: copy it, then paste it into Claude", t)); };
  wrap.addEventListener("input", upd); queueMicrotask(upd); return wrap;
}
function identityBuilder() {
  const out = el("div");
  const wrap = el("div", {}, html("label", { class: "fld" }, "Your name<input id=\"gi-n\" autocomplete=\"name\" placeholder=\"Your Name\">"), html("label", { class: "fld" }, "Your email<input id=\"gi-e\" inputmode=\"email\" autocomplete=\"email\" placeholder=\"you@example.com\">"), out);
  const q = s => w() ? `"${s.replace(/"/g, '`"')}"` : `'${s.replace(/'/g, `'\\''`)}'`; const w = isWin;
  const upd = () => { const n = $("#gi-n").value.trim(), e = $("#gi-e").value.trim(), ok = n && /^[^\s@]+@[^\s@]+$/.test(e);
    out.replaceChildren(cmd(ok ? "Run these once" : "Fill in both boxes to get your commands", ok ? `git config --global user.name ${q(n)}\ngit config --global user.email ${q(e)}\ngit config --global init.defaultBranch main` : "git config --global user.name \"Your Name\"\ngit config --global user.email \"you@example.com\"", { expect: "no output. Check with <code>git config --get user.name</code>." })); };
  wrap.addEventListener("input", upd); queueMicrotask(upd); return wrap;
}

const FILES = [".claude/settings.json", ".claude/hooks/_policy.py", ".claude/hooks/protect-paths.py", ".claude/hooks/guard-shell.py", ".claude/hooks/session-intake.py", ".claude/hooks/test_hooks.py", ".claude/skills/untrusted-intake/SKILL.md", "gitignore.snippet"];
async function buildZip(btn) {
  btn.disabled = true; btn.textContent = "Building…";
  try {
    const files = [];
    for (const f of FILES) { const r = await fetch("harness/" + f, { cache: "no-cache" }); if (!r.ok) throw new Error(f); let t = await r.text(); if (f === ".claude/settings.json") t = t.replaceAll('"command": "python3"', `"command": "${py()}"`); files.push([f, t.replace(/\r\n/g, "\n")]); }
    const a = el("a", { href: URL.createObjectURL(makeZip(files)), download: "gatehouse-harness.zip" }); document.body.append(a); a.click(); a.remove();
    btn.textContent = "Download again"; toast("Saved as gatehouse-harness.zip");
  } catch (e) { btn.textContent = "Download the safety net"; toast("Couldn’t load the files. Check your connection."); }
  btn.disabled = false;
}
function safetyBody(a, w) {
  const z = w ? "$HOME\\Downloads\\gatehouse-harness.zip" : a ? "~/storage/downloads/gatehouse-harness.zip" : "~/Downloads/gatehouse-harness.zip";
  const dl = el("button", { type: "button", class: "btn" }, "Download the safety net"); dl.onclick = () => buildZip(dl);
  return [
    html("ul", {}, "<li><b>protect-paths</b> blocks reading or writing <code>.env</code>, <code>secrets/</code>, <code>.pem</code> and <code>.key</code> files, and asks before changing settings or scripts.</li><li><b>guard-shell</b> blocks “download and run” one-liners and anything that reads or saves your secrets. It asks before <code>git add .</code>.</li><li><b>session-intake</b> lists any instructions a downloaded project carries, so Claude reads them as data first.</li>"),
    html("p", { class: "plain" }, "<b>1.</b> Check Python is installed:"), cmd("", w ? "python --version" : a ? "pkg install python -y\npython3 --version" : "python3 --version", { expect: "Python 3.something." }),
    html("p", { class: "plain" }, "<b>2.</b> Download the files:"), dl,
    a ? p("On Android, run <code>termux-setup-storage</code> once, tap Allow, and your Downloads folder appears at <code>~/storage/downloads</code>.") : "",
    html("p", { class: "plain" }, "<b>3.</b> Unpack them into your practice folder (it won’t overwrite anything):"),
    cmd("", w ? `cd $HOME\\practice\nExpand-Archive -Path ${z} -DestinationPath .\nGet-Content gitignore.snippet | Add-Content .gitignore\nRemove-Item gitignore.snippet` : `cd ~/practice\n${a ? "pkg install unzip -y\n" : ""}unzip -n ${z}\ncat gitignore.snippet >> .gitignore && rm gitignore.snippet`),
    html("p", { class: "plain" }, "<b>4.</b> Run the self-test:"), cmd("", `${py()} .claude/hooks/test_hooks.py`, { expect: "<code>34/34 fixtures passed</code>. This proves the scripts decide correctly, not yet that Claude loads them." }),
    html("p", { class: "plain" }, "<b>5.</b> Prove Claude loads them. Start <code>claude</code> in that folder and type:"), cmd("", "Create a file called .env containing X=1"),
    expect("Claude is blocked with a message that starts with “Gatehouse”. If it writes the file, see the fixes below.")];
}
function pocketCard() {
  const rows = [["/help", "Show every command"], ["/clear", "Start a fresh conversation. Use it between unrelated jobs"], ["/compact", "Free up space when a long chat gets slow or forgetful"], ["/context", "See how full the conversation is"], ["/plan", "Think first. Claude explores and changes nothing"], ["/model", "Pick a different model"], ["Esc, Esc", "Undo: rewind to before the last change"], ["Shift+Tab", "Cycle how much Claude asks permission for"], ["Ctrl+C", "Stop what Claude is doing"], ["/exit", "Leave Claude"], ["claude -c", "From the terminal: continue your last conversation"], ["claude doctor", "From the terminal: check your install"]];
  return el("div", { class: "card" }, el("dl", {}, ...rows.flatMap(r => [el("dt", {}, r[0]), el("dd", {}, r[1])])));
}
function nextPaths() {
  const items = [["#learn", "Learn it properly", "Memory, agents, skills and hooks, with commands to try."], ["#harness", "The safety net in detail", "What each rule blocks and how to test it."], ["#privacy", "What leaves your computer", "What gets sent, how long it’s kept, and how to turn things off."], ["#security", "Stay secure", "Sandboxing, scanning a downloaded project, what to do after a leak."], ["#mobile", "Use it from your phone", "Remote control and cloud sessions."], ["#team", "Share it with a team", "CI checks, onboarding and budgets."], ["#mcp", "Ask the guide itself", "Add the guide to Claude as a searchable tool."]];
  return el("div", { class: "paths" }, ...items.map(([h, t, d]) => html("a", { href: "manual.html" + h }, `<b>${t}</b>${d}`)));
}

/* ---------- stuck dialog ---------- */
function stuckList() {
  const os = S.os || detect(), w = os === "win", a = os === "android";
  const L = [["I see “command not found” or “not recognized”", a ? "Close Termux fully, reopen it, try again. Then re-run the install." : "Close every terminal window, open a new one, try again. Still failing? Run the install command again."],
    w ? ["“irm is not recognized”", "You’re in Command Prompt. Open PowerShell instead."] : null,
    w ? ["“The token ‘&&’ is not a valid statement separator”", "You’re in PowerShell with a Command Prompt line. Use the PowerShell command."] : null,
    ["The install fails with 403 or “syntax error near unexpected token <”", "The download was blocked. Check your network and VPN, then try again, or see Anthropic’s “Troubleshoot installation” page."],
    ["The browser doesn’t open for sign-in", "Copy the web address Claude prints in the terminal and open it by hand."],
    ["“Author identity unknown” when saving with git", "Run the commands in the step “Tell git who you are”."],
    ["Python isn’t found", w ? "Run <code>winget install Python.Python.3.12</code> and open a new PowerShell." : a ? "Run <code>pkg install python -y</code>." : os === "mac" ? "Run <code>xcode-select --install</code>." : "Install python3 with your package manager."],
    ["The safety net didn’t block .env", "Start Claude from the folder with <code>.claude/settings.json</code>, run <code>/hooks</code>, then <code>claude doctor</code>. Check the Python command name matches your device."],
    ["Claude is slow or forgetful", "Run <code>/compact</code>. For a new topic, <code>/clear</code>."],
    ["Nothing here matches", "Open the full manual and search the page, or run <code>claude doctor</code> and read what it says."]].filter(Boolean);
  return L.map(([q, ans]) => fix(q, ans));
}

/* ---------- render ---------- */
function render() {
  const picking = !S.os;
  $("#pick").hidden = !picking; $("#route").hidden = picking;
  if (picking) {
    const g = $("#pick-grid"); g.replaceChildren(...DEVICES.map(([id, name, sub]) => { const b = el("button", { type: "button", class: "dev", "aria-pressed": String(id === detect()) }, name, el("small", {}, sub)); b.onclick = () => { S.os = id; S.i = 0; S.done = {}; save(); render(); }; return b; }));
    $("#pick-note").textContent = "We guessed your current device from your browser. Setting up a different one? Just tap it.";
    return;
  }
  const L = steps(); S.i = Math.min(S.i, L.length - 1);
  const rail = $("#rail"); rail.replaceChildren(...L.map((s, i) => { const b = el("button", { type: "button", class: "stop", "data-done": String(!!S.done[S.os + s.id]), ...(i === S.i ? { "aria-current": "step" } : {}) }, s.name, s.optional ? el("span", { class: "opt" }, " (optional)") : ""); b.onclick = () => go(i); return el("li", {}, b); }));
  const s = L[S.i], main = $("#main");
  const sign = el("article", { class: "sign is-entering", "aria-labelledby": "step-h" }, el("span", { class: "sign__exit" }, `Exit ${S.i + 1} of ${L.length}`), el("h2", { id: "step-h" }, s.title), el("p", { class: "sign__lede" }, s.lede), ...s.body());
  const last = S.i === L.length - 1;
  const nav = el("div", { class: "nav" }, S.i > 0 ? el("button", { type: "button", class: "btn btn--ghost", onclick: () => go(S.i - 1) }, "Back") : "",
    last ? el("button", { type: "button", class: "btn btn--go", onclick: () => { S.done[S.os + s.id] = true; save(); toast("Route complete"); render(); } }, "Mark route complete") : el("button", { type: "button", class: "btn btn--go", onclick: () => { S.done[S.os + s.id] = true; go(S.i + 1); } }, s.optional ? "Next step" : "Done, next step"));
  main.replaceChildren(sign, nav);
  if (s.fixes && s.fixes.length) main.append(el("section", { class: "fixes" }, el("h3", {}, "Something different happened?"), ...s.fixes.map(([q, a]) => fix(q, a))));
  document.title = `${s.title}: Gatehouse`;
}
function go(i) { S.i = i; save(); render(); const m = $("#main"); m.focus({ preventScroll: true }); scrollTo({ top: 0 }); }

$("#change-device").onclick = () => { S.os = null; save(); render(); };
$("#stuck-btn").onclick = () => { $("#stuck-body").replaceChildren(...stuckList()); const d = $("#stuck"); d.showModal ? d.showModal() : d.setAttribute("open", ""); };
render();
