/* Mastercommerce Community. Load AFTER mc-api.js and script.js.
   Everything learners type is added with textContent, never as HTML. */
(function () {
  // id, name, description
  var CHANNELS = [
    ["general", "General", "Study methods, exam preparation and general questions."],
    ["accounting", "Accounting", "Journals, ledgers and financial statements."],
    ["economics", "Economics", "Markets, graphs, policy and the economy."],
    ["mathematics", "Maths", "Methods and worked solutions. Show your working."],
    ["business", "Business", "Business Studies: ownership, strategy and ethics."]];
  // Line icons drawn in the same style as the app menu.
  var ICONS = {
    general: "M4 5h16v11H9l-5 4V5z",
    accounting: "M5 4h14v16H5V4zM9 4v16M12 9h4M12 13h4",
    economics: "M4 4v16h16M7 15l4-4 3 3 5-6M15 8h4v4",
    mathematics: "M17 5H7l6 7-6 7h10",
    business: "M4 8h16v11H4V8zM9 8V5h6v3M4 13h16",
    back: "M19 12H5M11 6l-6 6 6 6",
    close: "M6 6l12 12M18 6L6 18"
  };
  function icon(name) {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg"), path = document.createElementNS(ns, "path");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", "cm-svg");
    path.setAttribute("d", ICONS[name]);
    svg.appendChild(path);
    return svg;
  }
  var REASONS = ["Bullying or insults", "Sharing personal details", "Inappropriate content", "Spam or advert", "Cheating or leaked paper", "Other"];
  function info(id) { return CHANNELS.filter(function (c) { return c[0] === id; })[0] || CHANNELS[0]; }
  function avatar(name) {
    var a = el("span", "cm-avatar", String(name || "?").charAt(0).toUpperCase());
    a.setAttribute("aria-hidden", "true");
    return a;
  }
  var PAGE = 30;
  var panel, body, titleEl, me = null, channel = "general", limit = PAGE, turn = 0, back = null;

  function db() { return window.MC && window.MC.client; }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function button(text, cls, onClick) {
    var b = el("button", cls, text);
    b.type = "button";
    b.addEventListener("click", async function () {
      if (b.disabled) return;
      b.disabled = true;
      try { await onClick(); } catch (e) { alert(friendly(e)); }
      b.disabled = false;
    });
    return b;
  }
  function friendly(e) {
    var m = String((e && e.message) || "");
    if (/reserved|too fast/i.test(m)) return m;
    if (/duplicate|unique/i.test(m)) return "That name is already taken. Please choose another.";
    if (/fetch|network/i.test(m)) return "No connection. Check your internet and try again.";
    return "Something went wrong. Please try again.";
  }
  async function run(query) {
    var r = await query;
    if (r.error) throw r.error;
    return r.data;
  }
  function when(iso) {
    var s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 60) return "just now";
    if (s < 3600) return Math.floor(s / 60) + " min ago";
    if (s < 86400) return Math.floor(s / 3600) + " h ago";
    return new Date(iso).toLocaleDateString("en-ZA", { day: "numeric", month: "short" });
  }
  function note(text) { return el("p", "cm-note", text); }

  /* ---------- panel ---------- */
  function build() {
    panel = el("div", "cm-panel");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Mastercommerce Community");
    var head = el("header", "cm-head");
    var backBtn = button("", "cm-icon", function () { if (back) back(); else close(); });
    backBtn.setAttribute("aria-label", "Back");
    titleEl = el("strong", "", "Community");
    var x = button("", "cm-icon", close);
    backBtn.append(icon("back"));
    x.append(icon("close"));
    x.setAttribute("aria-label", "Close community");
    head.append(backBtn, titleEl, x);
    body = el("div", "cm-body");
    panel.append(head, body);
    document.body.appendChild(panel);
  }
  function close() { turn++; if (panel) panel.classList.remove("show"); }

  // Clears the screen. Returns a check that tells slow requests whether they are out of date.
  function screen(title, goBack) {
    var mine = ++turn;
    titleEl.textContent = title;
    back = goBack || null;
    body.textContent = "";
    body.scrollTop = 0;
    var box = el("div", "cm-wrap");
    body.appendChild(box);
    return { box: box, stale: function () { return mine !== turn; } };
  }
  function failed(s, err, retry) {
    if (s.stale()) return;
    console.warn("Community:", err);
    s.box.textContent = "";
    s.box.append(note(friendly(err)), button("Try again", "cm-main", retry));
  }

  async function open() {
    if (!panel) build();
    var main = document.querySelector(".main");
    if (main) panel.style.background = getComputedStyle(main).backgroundColor;
    panel.classList.add("show");
    var s = screen("Community");
    s.box.append(note("Loading..."));
    try {
      var user = db() ? await window.MC.user() : null;
      if (s.stale()) return;
      if (!user) {
        me = null;
        s.box.textContent = "";
        s.box.append(el("h2", "", "Learn together"), note("Log in to ask questions and help other learners."),
          button("Log in / Sign up", "cm-main", function () {
            window.MC.showLogin("Log in to join the Mastercommerce Community.", "login");
          }));
        return;
      }
      me = await run(db().rpc("mc_me"));
      if (s.stale()) return;
      if (me && me.user_id) list(); else join(user);
    } catch (e) { failed(s, e, open); }
  }

  /* ---------- first visit ---------- */
  function join(user) {
    var s = screen("Join the community");
    var name = el("input", "cm-field");
    name.maxLength = 30;
    name.value = user.firstName || "";
    name.setAttribute("aria-label", "Display name");
    var rules = el("ul", "cm-rules");
    ["Be respectful. No bullying or insults.",
     "Never share phone numbers, addresses, passwords or other personal details.",
     "Keep posts about learning. No adverts, and no leaked exam papers.",
     "Help others understand. Do not just hand out answers to tests.",
     "Report anything that makes you uncomfortable."].forEach(function (r) { rules.append(el("li", "", r)); });
    var agree = el("input"); agree.type = "checkbox";
    var label = el("label", "cm-check");
    label.append(agree, el("span", "", "I agree to these rules. I am 18 or older, or my parent or guardian allows me to join."));
    var msg = el("p", "cm-error");
    s.box.append(el("label", "cm-label", "Name other learners will see"), name, rules, label, msg,
      button("Join", "cm-main", async function () {
        msg.textContent = "";
        if (name.value.trim().length < 2) { msg.textContent = "Please enter a name of at least 2 letters."; return; }
        if (!agree.checked) { msg.textContent = "Please tick the box to continue."; return; }
        try {
          await run(db().from("mc_profiles").insert({ display_name: name.value.trim() }));
          open();
        } catch (e) { msg.textContent = friendly(e); }
      }));
  }

  /* ---------- shared bits ---------- */
  function byline(item) {
    var a = item.author || {};
    var line = el("div", "cm-by");
    line.append(avatar(a.display_name), el("b", "", a.display_name || "Learner"));
    if (a.is_admin) line.append(el("span", "cm-badge", "Admin"));
    line.append(el("span", "", when(item.created_at)));
    if (item.hidden) line.append(el("span", "cm-badge", "Hidden, awaiting review"));
    return line;
  }
  function actions(kind, item, afterDelete) {
    var row = el("div", "cm-actions");
    var own = item.author_id === me.user_id;
    if (!own && !me.is_blocked) {
      row.append(button("Report", "cm-link", function () {
        sheet("Report this " + kind, "Why are you reporting it? The admin will review it.", function (box, done) {
          REASONS.forEach(function (reason) {
            box.append(button(reason, "cm-choice", async function () {
              var report = { reason: reason }; report[kind + "_id"] = item.id;
              var r = await db().from("mc_reports").insert(report);
              if (r.error && r.error.code !== "23505") throw r.error;
              done("Report sent. Thank you for keeping the community safe.");
            }));
          });
        });
      }));
    }
    if (own || me.is_admin) {
      row.append(button("Delete", "cm-link", async function () {
        if (!confirm("Delete this " + kind + "? This cannot be undone.")) return;
        await run(db().from(kind === "post" ? "mc_posts" : "mc_replies").delete().eq("id", item.id));
        afterDelete();
      }));
    }
    if (!own && me.is_admin && !(item.author || {}).is_admin) {
      row.append(button("Block user", "cm-link", async function () {
        if (!confirm("Stop " + item.author.display_name + " from posting?")) return;
        await run(db().rpc("mc_admin_block", { target: item.author_id, blocked: true }));
        alert("User blocked. You can unblock them under Admin.");
      }));
    }
    return row;
  }

  /* ---------- channel list ---------- */
  async function list() {
    var s = screen("Community");
    var c = info(channel);
    var tabs = el("nav", "cm-tabs");
    tabs.setAttribute("aria-label", "Subjects");
    CHANNELS.forEach(function (t) {
      var tab = button("", "cm-tab" + (t[0] === channel ? " on" : ""), function () { channel = t[0]; limit = PAGE; list(); });
      tab.append(icon(t[0]), el("span", "", t[1]));
      if (t[0] === channel) tab.setAttribute("aria-current", "page");
      tabs.append(tab);
    });
    var hero = el("section", "cm-hero");
    var intro = el("div");
    intro.append(el("h2", "", c[1]), el("p", "", c[2]));
    hero.append(intro);
    if (!me.is_blocked) hero.append(button("Ask a question", "cm-main", compose));
    var bar = el("div", "cm-bar");
    bar.append(el("h3", "", "Latest discussions"), button("Refresh", "cm-link", list));
    if (me.is_admin) bar.append(button("Admin", "cm-link", reports));
    var items = el("div");
    items.append(note("Loading..."));
    s.box.append(tabs, hero, bar);
    if (me.is_blocked) s.box.append(note("You can read, but the admin has stopped you from posting."));
    s.box.append(items);
    try {
      var posts = await run(db().from("mc_posts")
        .select("id,author_id,title,body,hidden,created_at,author:mc_profiles!mc_posts_author_id_fkey(display_name,is_admin),mc_replies(count)")
        .eq("channel", channel).order("created_at", { ascending: false }).limit(limit));
      if (s.stale()) return;
      items.textContent = "";
      if (!posts.length) items.append(el("div", "cm-empty", "Nothing here yet. Ask the first " + c[1] + " question and get this subject started."));
      posts.forEach(function (p) {
        var card = el("button", "cm-card");
        card.type = "button";
        var n = (p.mc_replies && p.mc_replies[0] && p.mc_replies[0].count) || 0;
        card.append(byline(p), el("h4", "", p.title), el("p", "cm-preview", p.body),
          el("span", "cm-count" + (n ? "" : " none"), n ? n + (n === 1 ? " reply" : " replies") : "Be the first to help"));
        card.addEventListener("click", function () { thread(p.id); });
        items.append(card);
      });
      if (posts.length === limit) items.append(button("Load older posts", "cm-soft", function () { limit += PAGE; list(); }));
    } catch (e) { failed(s, e, list); }
  }

  function compose() {
    var label = info(channel)[1];
    var s = screen("New post in " + label, list);
    var title = el("input", "cm-field"); title.placeholder = "Title, e.g. How do I balance a ledger?"; title.maxLength = 120;
    var text = el("textarea", "cm-field"); text.placeholder = "Explain your question or idea"; text.maxLength = 4000; text.rows = 7;
    var msg = el("p", "cm-error");
    s.box.append(title, text, msg, button("Post", "cm-main", async function () {
      msg.textContent = "";
      if (title.value.trim().length < 3 || !text.value.trim()) { msg.textContent = "Add a title (3+ letters) and a message."; return; }
      try {
        await run(db().from("mc_posts").insert({ channel: channel, title: title.value.trim(), body: text.value.trim() }));
        if (!s.stale()) list();
      } catch (e) { msg.textContent = friendly(e); }
    }));
    title.focus();
  }

  /* ---------- one discussion ---------- */
  async function thread(id) {
    var s = screen("Discussion", list);
    s.box.append(note("Loading..."));
    try {
      var results = await Promise.all([
        run(db().from("mc_posts")
          .select("id,author_id,title,body,hidden,created_at,author:mc_profiles!mc_posts_author_id_fkey(display_name,is_admin)")
          .eq("id", id).maybeSingle()),
        run(db().from("mc_replies")
          .select("id,author_id,body,hidden,created_at,author:mc_profiles!mc_replies_author_id_fkey(display_name,is_admin)")
          .eq("post_id", id).order("created_at", { ascending: true }).limit(500))
      ]);
      if (s.stale()) return;
      var post = results[0], replies = results[1];
      s.box.textContent = "";
      if (!post) { s.box.append(note("This post is no longer available.")); return; }
      var top = el("article", "cm-post");
      top.append(byline(post), el("h2", "", post.title), el("p", "cm-text", post.body), actions("post", post, list));
      var bar = el("div", "cm-bar");
      bar.append(el("h3", "", replies.length + (replies.length === 1 ? " reply" : " replies")),
        button("Refresh", "cm-link", function () { thread(id); }));
      s.box.append(top, bar);
      replies.forEach(function (r) {
        var item = el("article", "cm-reply");
        item.append(byline(r), el("p", "cm-text", r.body), actions("reply", r, function () { thread(id); }));
        s.box.append(item);
      });
      if (me.is_blocked || post.hidden) return;
      var text = el("textarea", "cm-field"); text.placeholder = "Write a reply"; text.maxLength = 2000; text.rows = 3;
      var msg = el("p", "cm-error");
      s.box.append(text, msg, button("Reply", "cm-main", async function () {
        msg.textContent = "";
        if (!text.value.trim()) return;
        try {
          await run(db().from("mc_replies").insert({ post_id: id, body: text.value.trim() }));
          if (!s.stale()) thread(id);
        } catch (e) { msg.textContent = friendly(e); }
      }));
    } catch (e) { failed(s, e, function () { thread(id); }); }
  }

  /* ---------- admin ---------- */
  async function reports() {
    var s = screen("Admin", list);
    s.box.append(note("Loading..."));
    try {
      var q = await run(db().rpc("mc_admin_queue"));
      if (s.stale()) return;
      s.box.textContent = "";
      s.box.append(el("h3", "", "Reported posts and replies"));
      if (!q.reports.length) s.box.append(note("Nothing has been reported."));
      q.reports.forEach(function (r) {
        var item = el("article", "cm-reply");
        var row = el("div", "cm-bar");
        row.append(
          button("Keep", "cm-soft", async function () { await run(db().rpc("mc_admin_keep", { kind: r.kind, item: r.id })); reports(); }),
          button("Delete", "cm-soft", async function () {
            if (!confirm("Delete this " + r.kind + "?")) return;
            await run(db().from(r.kind === "post" ? "mc_posts" : "mc_replies").delete().eq("id", r.id)); reports();
          }),
          button("Block user", "cm-soft", async function () {
            if (!confirm("Stop " + r.author + " from posting?")) return;
            await run(db().rpc("mc_admin_block", { target: r.author_id, blocked: true })); reports();
          }));
        item.append(el("div", "cm-by", r.author + "'s " + r.kind + ", reported " + r.reports + (r.reports === 1 ? " time" : " times")),
          el("p", "cm-note", "Reason: " + r.reasons), el("p", "cm-text", r.text), row);
        s.box.append(item);
      });
      s.box.append(el("h3", "", "Bug reports"));
      if (!q.bugs.length) s.box.append(note("No open bugs."));
      q.bugs.forEach(function (g) {
        var item = el("article", "cm-reply");
        item.append(el("div", "cm-by", g.email || "Visitor"), el("p", "cm-text", g.message), el("p", "cm-note", g.device || ""),
          button("Mark as fixed", "cm-soft", async function () { await run(db().rpc("mc_admin_bug_done", { item: g.id })); reports(); }));
        s.box.append(item);
      });
      if (q.blocked.length) s.box.append(el("h3", "", "Blocked users"));
      q.blocked.forEach(function (u) {
        var row = el("div", "cm-bar");
        row.append(el("span", "", u.display_name), button("Unblock", "cm-soft", async function () {
          await run(db().rpc("mc_admin_block", { target: u.user_id, blocked: false })); reports();
        }));
        s.box.append(row);
      });
    } catch (e) { failed(s, e, reports); }
  }

  /* ---------- pop-up sheet (report reasons, bug report) ---------- */
  function closeSheet() { var o = document.querySelector(".cm-overlay"); if (o) o.remove(); }
  function sheet(title, text, fill) {
    closeSheet();
    var overlay = el("div", "cm-overlay");
    var box = el("div", "cm-sheet");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", title);
    box.append(el("h2", "", title), el("p", "cm-note", text));
    function done(message) {
      box.textContent = "";
      box.append(el("h2", "", "Sent"), el("p", "cm-note", message), button("Close", "cm-main", closeSheet));
    }
    fill(box, done);
    box.append(button("Cancel", "cm-link", closeSheet));
    overlay.addEventListener("click", function (e) { if (e.target === overlay) closeSheet(); });
    overlay.append(box);
    document.body.appendChild(overlay);
  }
  function bugReport() {
    sheet("Report a bug", "What went wrong, and what were you doing when it happened?", function (box, done) {
      var input = el("textarea", "cm-field"); input.rows = 5; input.maxLength = 2000;
      input.setAttribute("aria-label", "Describe the bug");
      var msg = el("p", "cm-error");
      box.append(input, msg, button("Send bug report", "cm-main", async function () {
        msg.textContent = "";
        if (input.value.trim().length < 5) { msg.textContent = "Please describe the problem in a few words."; return; }
        if (!db()) { msg.textContent = "Could not connect. Email pdwebappdevelopment@gmail.com instead."; return; }
        try {
          var device = (navigator.userAgent + " | " + window.innerWidth + "x" + window.innerHeight).slice(0, 300);
          await run(db().from("mc_bugs").insert({ message: input.value.trim(), device: device }));
          done("Thank you. Your bug report was sent to the developer.");
        } catch (e) { msg.textContent = friendly(e); }
      }));
      setTimeout(function () { input.focus(); }, 50);
    });
  }

  /* ---------- hook into the app ---------- */
  function closeMenu() {
    document.getElementById("sidebar").classList.remove("open");
    document.getElementById("sidebarOverlay").classList.remove("show");
  }
  var bug = document.getElementById("bugButton");
  if (bug) bug.addEventListener("click", function () { closeMenu(); bugReport(); });
  var nav = document.getElementById("communityButton");
  if (nav) nav.addEventListener("click", function () {
    closeMenu();
    open();
  });
  ["homeButton", "newChatButton"].forEach(function (id) {
    var b = document.getElementById(id);
    if (b) b.addEventListener("click", close);
  });
  var hist = document.getElementById("mcHistList");
  if (hist) hist.addEventListener("click", close);
  document.addEventListener("keydown", function (e) { if (e.key !== "Escape") return; if (document.querySelector(".cm-overlay")) closeSheet(); else close(); });
  function authChanged() { me = null; if (panel && panel.classList.contains("show")) open(); }
  window.addEventListener("mc-auth-changed", authChanged);
  var logout = document.getElementById("logoutButton");
  if (logout) logout.addEventListener("click", close);
})();
