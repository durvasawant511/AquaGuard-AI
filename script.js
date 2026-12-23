(function () {
  "use strict";

  var STORAGE_KEY = "aquaguard.reports.v1";
  var VIEWS = ["home", "report", "assistant", "safety", "dashboard"];

  var state = { reports: [] };
  var filter = "all";
  var chatToken = 0;

  var nav = document.getElementById("site-nav");
  var navToggle = document.querySelector(".nav-toggle");
  var reportForm = document.getElementById("report-form");
  var successBanner = document.getElementById("report-success");
  var successText = document.getElementById("report-success-text");
  var description = document.getElementById("description");
  var descriptionCount = document.getElementById("description-count");
  var observedOn = document.getElementById("observed-on");
  var chatLog = document.getElementById("chat-log");
  var chatForm = document.getElementById("chat-form");
  var chatInput = document.getElementById("chat-input");
  var chatHint = document.getElementById("chat-hint");
  var filtersEl = document.getElementById("filters");
  var reportList = document.getElementById("report-list");

  var welcomeText =
    "Hello. I am the AquaGuard demonstration guide.\n\nI can explain general water-safety ideas, such as notices, boiling, storage, cloudy water, wells, floods, and Sustainable Development Goal 6.\n\nI cannot test water, predict lab results, or certify that any water is safe to drink. Replies are written educational notes chosen on this page. They are not live AI predictions.";

  function sampleReports() {
    return [
      {
        id: "sample-riverside",
        location: "Riverside Market standpipe",
        issueType: "Discolored or cloudy water",
        severity: "Moderate",
        observedOn: "2026-12-20",
        description:
          "Sample report: water from the public standpipe ran brown for about ten minutes after the morning rush, then cleared. People filled containers before it cleared.",
        createdAt: "2026-12-20T08:30:00.000Z",
        origin: "sample"
      },
      {
        id: "sample-well",
        location: "North ward community well",
        issueType: "Unusual taste or odor",
        severity: "High",
        observedOn: "2026-12-18",
        description:
          "Sample report: several households described a metallic taste and a rotten-egg smell after heavy rain. Families switched to stored water while they waited for advice from the local health post.",
        createdAt: "2026-12-18T15:10:00.000Z",
        origin: "sample"
      },
      {
        id: "sample-oak",
        location: "Oak Street near the school gate",
        issueType: "Leak or burst pipe",
        severity: "Low",
        observedOn: "2026-12-15",
        description:
          "Sample report: a steady leak from a joint in the footpath has pooled for three days. The flow is clear, and the school is using its stored tank.",
        createdAt: "2026-12-15T11:00:00.000Z",
        origin: "sample"
      }
    ];
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || !Array.isArray(data.reports)) return null;
      return data;
    } catch (error) {
      return null;
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function uid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "r-" + Date.now() + "-" + Math.random().toString(16).slice(2);
  }

  function sortedReports() {
    return state.reports.slice().sort(function (a, b) {
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
  }

  function formatWhen(iso) {
    var date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "Unknown date";
    return date.toLocaleString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit"
    });
  }

  function formatDay(value) {
    if (!value) return "Date not recorded";
    var date = new Date(value + "T00:00:00");
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric"
    });
  }

  function severityClass(level) {
    if (level === "High") return "badge-high";
    if (level === "Moderate") return "badge-moderate";
    return "badge-low";
  }

  function closeNav() {
    nav.classList.remove("is-open");
    navToggle.setAttribute("aria-expanded", "false");
    navToggle.querySelector(".visually-hidden").textContent = "Open menu";
  }

  function showView(name, options) {
    var view = VIEWS.indexOf(name) === -1 ? "home" : name;
    document.querySelectorAll(".view").forEach(function (section) {
      section.hidden = section.id !== view;
    });
    document.querySelectorAll(".nav-link").forEach(function (link) {
      var active = link.getAttribute("href") === "#" + view;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    if (view === "home") renderHome();
    if (view === "dashboard") renderDashboard();
    closeNav();
    window.scrollTo(0, 0);
    if (options && options.focus) {
      var heading = document.querySelector("#" + view + " h1");
      if (heading) {
        heading.setAttribute("tabindex", "-1");
        heading.focus();
      }
    }
  }

  function currentView() {
    var hash = location.hash.replace("#", "");
    return VIEWS.indexOf(hash) === -1 ? "home" : hash;
  }

  function renderHome() {
    var reports = sortedReports();
    document.getElementById("home-count").textContent = String(reports.length);
    var list = document.getElementById("home-latest");
    list.replaceChildren();
    if (!reports.length) {
      var empty = document.createElement("li");
      empty.textContent = "No reports saved yet.";
      list.appendChild(empty);
      return;
    }
    reports.slice(0, 3).forEach(function (report) {
      var item = document.createElement("li");
      item.textContent = report.location;
      var meta = document.createElement("span");
      meta.textContent = report.issueType;
      item.appendChild(meta);
      list.appendChild(item);
    });
  }

  function setError(input, errorEl, message) {
    if (message) {
      errorEl.hidden = false;
      errorEl.textContent = message;
      input.setAttribute("aria-invalid", "true");
    } else {
      errorEl.hidden = true;
      errorEl.textContent = "";
      input.removeAttribute("aria-invalid");
    }
  }

  function todayISO() {
    var now = new Date();
    var month = String(now.getMonth() + 1).padStart(2, "0");
    var day = String(now.getDate()).padStart(2, "0");
    return now.getFullYear() + "-" + month + "-" + day;
  }

  function updateCount() {
    descriptionCount.textContent = description.value.length + " / 1000";
  }

  function validateReport() {
    var location = document.getElementById("location");
    var issueType = document.getElementById("issue-type");
    var severity = document.getElementById("severity");
    var errors = [];

    var locationMessage = "";
    if (location.value.trim().length < 3) {
      locationMessage = "Enter a place name, address, or landmark with at least 3 characters.";
      errors.push(location);
    }
    setError(location, document.getElementById("location-error"), locationMessage);

    var typeMessage = "";
    if (!issueType.value) {
      typeMessage = "Choose the issue that best matches what you noticed.";
      errors.push(issueType);
    }
    setError(issueType, document.getElementById("issue-type-error"), typeMessage);

    var severityMessage = "";
    if (!severity.value) {
      severityMessage = "Choose how serious the concern looks to you.";
      errors.push(severity);
    }
    setError(severity, document.getElementById("severity-error"), severityMessage);

    var dateMessage = "";
    if (observedOn.value && observedOn.value > todayISO()) {
      dateMessage = "The date noticed cannot be in the future.";
      errors.push(observedOn);
    }
    setError(observedOn, document.getElementById("observed-error"), dateMessage);

    var descriptionMessage = "";
    if (description.value.trim().length < 20) {
      descriptionMessage = "Describe what you noticed in at least 20 characters.";
      errors.push(description);
    }
    setError(description, document.getElementById("description-error"), descriptionMessage);

    return errors;
  }

  function clearErrors() {
    ["location", "issue-type", "severity", "observed-on", "description"].forEach(function (id) {
      document.getElementById(id).removeAttribute("aria-invalid");
    });
    document.querySelectorAll(".field-error").forEach(function (el) {
      el.hidden = true;
      el.textContent = "";
    });
  }

  function onSubmitReport(event) {
    event.preventDefault();
    successBanner.hidden = true;
    var errors = validateReport();
    if (errors.length) {
      errors[0].focus();
      return;
    }

    var report = {
      id: uid(),
      location: document.getElementById("location").value.trim(),
      issueType: document.getElementById("issue-type").value,
      severity: document.getElementById("severity").value,
      observedOn: observedOn.value,
      description: description.value.trim(),
      createdAt: new Date().toISOString(),
      origin: "submitted"
    };
    state.reports.push(report);
    saveState();
    reportForm.reset();
    updateCount();
    clearErrors();
    successText.textContent =
      "“" + report.location + "” is saved in this browser (" + report.issueType + "). It was not sent to a water authority.";
    successBanner.hidden = false;
    renderHome();
    successBanner.focus();
  }

  function issueTypes() {
    return Array.prototype.map.call(
      document.querySelectorAll("#issue-type option"),
      function (option) {
        return option.value;
      }
    ).filter(Boolean);
  }

  function renderFilters() {
    filtersEl.replaceChildren();
    var types = ["all"].concat(issueTypes());
    types.forEach(function (type) {
      var button = document.createElement("button");
      button.type = "button";
      button.textContent = type === "all" ? "All" : type;
      button.setAttribute("aria-pressed", type === filter ? "true" : "false");
      button.addEventListener("click", function () {
        filter = type;
        renderDashboard();
      });
      filtersEl.appendChild(button);
    });
  }

  function renderSummary(reports) {
    var summary = document.getElementById("dash-summary");
    var yours = reports.filter(function (report) {
      return report.origin === "submitted";
    }).length;
    var samples = reports.filter(function (report) {
      return report.origin === "sample";
    }).length;
    summary.replaceChildren();
    [
      [reports.length, "Total reports"],
      [yours, "Saved by you"],
      [samples, "Sample reports"]
    ].forEach(function (pair) {
      var card = document.createElement("article");
      var strong = document.createElement("strong");
      strong.textContent = String(pair[0]);
      var label = document.createElement("span");
      label.textContent = pair[1];
      card.append(strong, label);
      summary.appendChild(card);
    });
  }

  function renderDashboard() {
    var reports = sortedReports();
    renderSummary(reports);
    renderFilters();
    var visible = reports.filter(function (report) {
      return filter === "all" || report.issueType === filter;
    });
    reportList.replaceChildren();

    if (!visible.length) {
      var empty = document.createElement("div");
      empty.className = "empty";
      var title = document.createElement("h2");
      title.textContent = reports.length ? "Nothing matches this filter" : "No reports yet";
      var copy = document.createElement("p");
      copy.textContent = reports.length
        ? "Choose All or another issue type to see the saved reports."
        : "Save a concern from Report Issue, or restore the sample reports.";
      var link = document.createElement("a");
      link.className = "btn btn-primary";
      link.href = "#report";
      link.dataset.view = "report";
      link.textContent = "Report an issue";
      empty.append(title, copy, link);
      reportList.appendChild(empty);
      return;
    }

    visible.forEach(function (report) {
      var card = document.createElement("article");
      card.className = "report-card";

      var top = document.createElement("div");
      top.className = "report-top";
      var headingWrap = document.createElement("div");
      var badges = document.createElement("div");
      badges.className = "badges";

      var origin = document.createElement("span");
      origin.className = "badge " + (report.origin === "sample" ? "badge-sample" : "badge-user");
      origin.textContent = report.origin === "sample" ? "Sample" : "Your report";

      var severity = document.createElement("span");
      severity.className = "badge " + severityClass(report.severity);
      severity.textContent = report.severity || "Unspecified";
      badges.append(origin, severity);

      var heading = document.createElement("h2");
      heading.textContent = report.location;
      var type = document.createElement("p");
      type.className = "meta";
      type.textContent = report.issueType;
      headingWrap.append(badges, heading, type);

      var remove = document.createElement("button");
      remove.type = "button";
      remove.className = "btn btn-danger btn-small";
      remove.textContent = "Delete";
      remove.addEventListener("click", function () {
        deleteReport(report.id);
      });
      top.append(headingWrap, remove);

      var body = document.createElement("p");
      body.textContent = report.description;
      var meta = document.createElement("p");
      meta.className = "meta";
      meta.textContent =
        "Noticed: " + formatDay(report.observedOn) + " · Saved: " + formatWhen(report.createdAt);

      card.append(top, body, meta);
      reportList.appendChild(card);
    });
  }

  function deleteReport(id) {
    var report = state.reports.find(function (item) {
      return item.id === id;
    });
    if (!report) return;
    var ok = window.confirm(
      "Remove the report for " + report.location + "? This deletes it from this browser only."
    );
    if (!ok) return;
    state.reports = state.reports.filter(function (item) {
      return item.id !== id;
    });
    saveState();
    renderHome();
    renderDashboard();
  }

  function clearReports() {
    if (!state.reports.length) return;
    var ok = window.confirm(
      "Clear every report stored by AquaGuard AI in this browser? You can restore the sample reports afterward."
    );
    if (!ok) return;
    state.reports = [];
    saveState();
    renderHome();
    renderDashboard();
  }

  function restoreSamples() {
    var existing = {};
    state.reports.forEach(function (report) {
      existing[report.id] = true;
    });
    var added = 0;
    sampleReports().forEach(function (report) {
      if (!existing[report.id]) {
        state.reports.push(report);
        added += 1;
      }
    });
    saveState();
    renderHome();
    renderDashboard();
    if (!added) {
      window.alert("The sample reports are already on this dashboard.");
    }
  }

  function addMessage(role, text, pending) {
    var item = document.createElement("article");
    item.className = "msg " + (role === "user" ? "msg-user" : "msg-guide");
    if (pending) item.className += " msg-pending";
    var label = document.createElement("p");
    label.className = "msg-label";
    label.textContent = role === "user" ? "You" : "Demonstration guide";
    var body = document.createElement("p");
    body.className = "msg-body";
    body.textContent = text;
    item.append(label, body);
    chatLog.appendChild(item);
    chatLog.scrollTop = chatLog.scrollHeight;
    return item;
  }

  function resetChat() {
    chatToken += 1;
    chatLog.replaceChildren();
    addMessage("guide", welcomeText);
    chatHint.hidden = true;
  }

  function replyFor(question) {
    var q = question.toLowerCase();

    var guides = [
      {
        test: /^(hi|hello|hey|good morning|good afternoon|good evening)\b/,
        answer:
          "Hello. Ask me about boiling, cloudy water, storage, wells, floods, filters, handwashing, reporting a concern, or Sustainable Development Goal 6.\n\nI am a demonstration guide. I cannot certify that water is safe to drink."
      },
      {
        test: /are you (an )?(ai|a bot|real)|language model|chatgpt|live ai|real ai/,
        answer:
          "I am a scripted demonstration inside AquaGuard AI. I choose a written educational reply by matching keywords. I am not a live AI service, and I do not predict water quality."
      },
      {
        test: /safe to drink|is (this|my|the|our) water safe|certif|potable|can i drink|okay to drink|ok to drink|predict/,
        answer:
          "I cannot certify drinking water as safe, and I cannot tell you whether your water is safe to drink. This demonstration does not test a sample and it does not make a live AI prediction.\n\nWhether water is safe depends on the source, treatment, pipes, and laboratory results. If a utility or health authority has issued a notice, follow that notice. If someone is seriously ill, contact local health services.\n\nYou can still record what you observed with Report Issue. That note stays in this browser."
      },
      {
        test: /boil|boiling|rolling boil|notice/,
        answer:
          "Start with any current notice from your water utility or health authority. A demonstration page cannot see whether your address is under a boil-water or do-not-drink notice.\n\nWhen boiling is the household method those authorities recommend, public-health guidance generally means heating the water until it reaches a rolling boil. Some authorities add extra time at high altitude. Boiling can kill many germs. It does not remove salt, many chemicals, or heavy metals.\n\nThis is general education, not a certification that boiled water from a specific tap is safe."
      },
      {
        test: /cloud|turbid|muddy|brown|discolor|dirty water|sediment/,
        answer:
          "Cloudy, brown, or muddy water can come from sediment in pipes, a disturbed source, or contamination. Color alone does not tell you which one it is, and clear water is not proof of safety.\n\nAvoid treating appearance as a test. Check for a local notice, and report what you saw, including when it started and whether it cleared. In AquaGuard AI that report stays on this device.\n\nI cannot judge a glass of water from a description."
      },
      {
        test: /chlorine|bleach|chemical smell|swimming pool/,
        answer:
          "A mild chlorine smell can mean a disinfectant is present, but a strong or unusual chemical odor should be reported to the water supplier. Do not guess that an odor makes water either safe or unsafe.\n\nHousehold chlorination has to follow an official instruction sheet from a health authority. This demonstration will not give a bleach dose. The wrong amount can leave water under-treated or too harsh to drink.\n\nI still cannot certify the water as safe."
      },
      {
        test: /flood|storm water|sewage/,
        answer:
          "Floodwater can mix with sewage, fuel, farm waste, and chemicals. Treat it as unsafe to drink, cook with, or play in. Follow local instructions before using a well, tank, or tap that floodwater may have reached.\n\nBoiling is not a complete answer when chemicals or fuel are involved. A health authority or utility should advise when a flooded supply can be used again.\n\nThis guide cannot inspect your home or certify the water."
      },
      {
        test: /lead|arsenic|metal|chemical|pesticide|nitrate/,
        answer:
          "Lead and many other chemicals cannot be seen, tasted, or smelled. A certified laboratory test is the reliable way to measure them. Utilities and health departments can explain which test fits a tap, well, or tank.\n\nFlushing times, filters, and treatment differ by contaminant and by plumbing. Follow local advice instead of a universal recipe from a webpage.\n\nAquaGuard AI cannot interpret a lab number or certify the water."
      },
      {
        test: /store|storage|container|jerrycan|jerry can|tank/,
        answer:
          "Keep drinking water in a food-safe container with a tight cover. Clean the container before you refill it. Pour or use a tap instead of dipping hands or a cup. Store it away from fuel, pesticides, and sunlight when you can, and use older water first.\n\nA clean container does not make unsafe source water safe. Treat water first with a method recommended by your health authority.\n\nThis is storage education, not a safety certification."
      },
      {
        test: /well|borehole|spring|groundwater/,
        answer:
          "A well or spring needs protection from surface runoff, latrines, animals, and spilled fuel. Regular testing through a certified local laboratory is how communities check groundwater. Rain, floods, and new nearby toilets can change the result.\n\nI cannot sample a well or tell you that it is safe to drink. Record any change in taste, odor, or clarity with Report Issue, then share that note with a local health office or technician."
      },
      {
        test: /hand ?wash|sanitation|toilet|latrine|hygiene|soap/,
        answer:
          "Safe water and safe sanitation belong together. Goal 6 covers both. Keep toilets and animal waste from draining toward wells, springs, and open tanks. Wash hands with soap and water after using the toilet, after cleaning a child, and before preparing food.\n\nHandwashing does not treat a contaminated water source. It reduces the chance of carrying germs to food and to your mouth.\n\nThis is hygiene education, not medical advice."
      },
      {
        test: /sick|ill|diarrhea|diarrhoea|vomit|cholera|typhoid|dehydr/,
        answer:
          "I cannot diagnose an illness. Severe diarrhea, vomiting, blood in stool, confusion, or very little urine — especially in infants, older adults, or pregnant people — needs prompt care from a clinic or emergency service.\n\nDuring a known waterborne outbreak, follow the local health authority on what to drink. Do not wait for this demonstration guide to approve the water. It cannot do that."
      },
      {
        test: /algae|scum|green water|bloom/,
        answer:
          "Green scum or an algae bloom on a pond, tank, or reservoir can release toxins that boiling may not destroy. Keep people and animals from drinking or playing in water with a visible bloom, and ask the local health or environment office before using it.\n\nA description cannot tell me which algae are present. I cannot certify the water as safe."
      },
      {
        test: /filter|purifier|reverse osmosis|ultraviolet|\buv\b|pitcher/,
        answer:
          "Filters are not interchangeable. Some reduce sediment, some reduce chlorine taste, some reduce specific microbes, and some are not meant for drinking water at all. Look for the certification mark the manufacturer claims, such as an NSF/ANSI standard, and match it to the problem you actually have.\n\nA filter does not fix every contaminant, and a clogged or expired cartridge can stop helping. This guide cannot recommend a product or certify filtered water as safe."
      },
      {
        test: /bottled|sachet|sealed water/,
        answer:
          "A sealed bottle is not automatically safer than a well-run tap. Check that the seal is intact and that you trust the seller, and do not refill single-use bottles unless you can clean them properly.\n\nBottled water can still be stored badly or be falsely labeled. I cannot certify a brand, a bottle, or a sachet as safe to drink."
      },
      {
        test: /sdg|sustainable development|goal 6|goal six/,
        answer:
          "Sustainable Development Goal 6 is Clean Water and Sanitation. It calls for safe and affordable drinking water, adequate sanitation and hygiene, better water quality, and protection of water-related ecosystems.\n\nAquaGuard AI is an independent classroom-style demonstration inspired by that goal. It is not a United Nations program, and using it does not measure progress toward the goal."
      },
      {
        test: /how (do|can|to).{0,40}report|report an issue|reporting/,
        answer:
          "Open Report Issue, enter a location, choose an issue type and how serious it looks, and describe what changed in at least a sentence. You can add the date you noticed it. Choose Save report.\n\nA success message means the note is in this browser’s local storage. Open Dashboard to review, filter, or delete it. The form does not contact a utility."
      },
      {
        test: /taste|odor|odour|smell|metallic|sulphur|sulfur/,
        answer:
          "A new taste or smell is a reason to pause and ask the water supplier what changed. Some harmless plumbing issues cause odors, and some serious contamination does not smell like anything.\n\nWrite down when it started, which taps are affected, and whether neighbors notice it. I cannot identify a chemical from a description or certify the water."
      },
      {
        test: /leak|burst|pressure|no water|shortage|dry/,
        answer:
          "A leak, a burst pipe, low pressure, or a dry source is worth recording: where it is, when it started, and who relies on that water. Low pressure can sometimes let dirty water enter pipes, so follow any utility advice before drinking it.\n\nUse Report Issue to keep that record on this device. Saving a report does not dispatch a repair crew, and I cannot certify the remaining water as safe."
      }
    ];

    for (var i = 0; i < guides.length; i += 1) {
      if (guides[i].test.test(q)) return guides[i].answer;
    }

    return (
      "I can share general water-safety education from this built-in demonstration guide. I do not have a live model, a sensor, or a laboratory connection, so I cannot judge a specific glass, tap, well, or bottle, and I cannot certify water as safe to drink.\n\nTry asking about boiling, cloudy water, storage, wells, floods, filters, handwashing, how to report an issue, or Sustainable Development Goal 6. For a supply you rely on, follow your local water utility or health authority."
    );
  }

  function askQuestion(question) {
    var clean = question.trim();
    if (!clean) {
      chatHint.hidden = false;
      chatInput.focus();
      return;
    }
    chatHint.hidden = true;
    chatInput.value = "";
    addMessage("user", clean);
    var token = ++chatToken;
    var pending = addMessage("guide", "Looking up the demonstration guide…", true);
    window.setTimeout(function () {
      if (token !== chatToken) return;
      pending.remove();
      addMessage("guide", replyFor(clean));
    }, 450);
  }

  function openAssistantWith(question) {
    if (location.hash !== "#assistant") location.hash = "#assistant";
    else showView("assistant", { focus: false });
    askQuestion(question);
  }

  function bind() {
    navToggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", open ? "true" : "false");
      navToggle.querySelector(".visually-hidden").textContent = open ? "Close menu" : "Open menu";
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeNav();
    });

    window.addEventListener("hashchange", function () {
      showView(currentView(), { focus: true });
    });

    document.body.addEventListener("click", function (event) {
      var ask = event.target.closest("[data-ask]");
      if (ask) {
        openAssistantWith(ask.getAttribute("data-ask"));
        return;
      }
      var link = event.target.closest("[data-view]");
      if (!link) return;
      var view = link.getAttribute("data-view");
      if (location.hash === "#" + view) {
        event.preventDefault();
        showView(view, { focus: true });
      }
    });

    observedOn.max = todayISO();
    description.addEventListener("input", updateCount);
    reportForm.addEventListener("submit", onSubmitReport);
    reportForm.addEventListener("reset", function () {
      window.setTimeout(function () {
        clearErrors();
        updateCount();
        successBanner.hidden = true;
      }, 0);
    });
    successBanner.tabIndex = -1;

    chatForm.addEventListener("submit", function (event) {
      event.preventDefault();
      askQuestion(chatInput.value);
    });
    document.getElementById("chat-clear").addEventListener("click", resetChat);
    document.getElementById("clear-reports").addEventListener("click", clearReports);
    document.getElementById("restore-samples").addEventListener("click", restoreSamples);
  }

  function init() {
    var stored = loadState();
    if (!stored) {
      state.reports = sampleReports();
      saveState();
    } else {
      state.reports = stored.reports.filter(function (report) {
        return report && report.id && report.location && report.issueType && report.description;
      });
    }
    bind();
    updateCount();
    resetChat();
    showView(currentView(), { focus: false });
    renderHome();
  }

  init();
})();
