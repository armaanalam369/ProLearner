/**
 * WiseChoice ApexPrep — Core Application Engine (v1.0)
 * Handles 8 test modes, 5-state palette, live timers, negative marking,
 * 5-stage spaced repetition, real-attempt analytics, Smart Notes, and LocalStorage.
 */
const STORAGE_KEY = "APEX_PREP_USER_STATE_V1";

const SRS_INTERVALS_DAYS = [0, 1, 3, 7, 14];
const SRS_STAGE_LABELS = ["Not Learned", "Learning", "Needs Revision", "Improving", "Mastered"];

const App = {
  state: {
    theme: "light",
    attempts: [],          // Completed test sessions
    questionStats: {},     // { [qId]: { attempts, correct, wrong, totalTimeSec, lastResult } }
    mistakes: {},          // { [qId]: { qId, wrongCount, lastWrongDate, selectedOption, stage, nextReviewDate, streak } }
    bookmarks: [],         // Array of question IDs
    reviewedNotes: [],     // Array of note IDs
    activeSession: null    // Unfinished test state for auto-resume
  },

  selectedMode: "full",
  oneLinerOnly: false,
  timerInterval: null,
  questionStartTime: null,

  init() {
    this.loadState();
    this.applyTheme();
    this.bindEvents();
    this.populateDropdowns();
    this.refreshAllViews();
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
  },

  loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        this.state = { ...this.state, ...JSON.parse(saved) };
      }
    } catch (e) {
      console.error("Failed to load state:", e);
    }
  },

  saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    this.updateBadges();
  },

  applyTheme() {
    document.documentElement.setAttribute("data-theme", this.state.theme);
  },

  bindEvents() {
    document.querySelectorAll(".nav-item").forEach(btn => {
      btn.addEventListener("click", () => {
        this.navigate(btn.dataset.view);
        document.getElementById("sidebar").classList.remove("open");
      });
    });

    document.getElementById("sidebarToggle").addEventListener("click", () => {
      document.getElementById("sidebar").classList.toggle("open");
    });

    document.getElementById("themeToggle").addEventListener("click", () => {
      this.state.theme = this.state.theme === "light" ? "dark" : "light";
      this.applyTheme();
      this.saveState();
    });

    document.querySelectorAll("#modeTabs .tab-btn").forEach(tab => {
      tab.addEventListener("click", () => {
        document.querySelectorAll("#modeTabs .tab-btn").forEach(t => t.classList.remove("active"));
        tab.classList.add("active");
        this.selectedMode = tab.dataset.mode;
        if (this.selectedMode === "practice") {
          document.getElementById("cfgInstantExp").checked = true;
        }
      });
    });

    // Keyboard Shortcuts during Active Exam
    document.addEventListener("keydown", (e) => {
      if (!this.state.activeSession || document.getElementById("activeExamPanel").style.display === "none") return;
      if (["1", "2", "3", "4"].includes(e.key)) this.selectOption(Number(e.key) - 1);
      if (e.key === "ArrowRight") this.nextQuestion();
      if (e.key === "ArrowLeft") this.prevQuestion();
    });
  },

  navigate(viewId) {
    document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
    document.querySelectorAll(".nav-item").forEach(n => n.classList.remove("active"));

    const targetView = document.getElementById(`view-${viewId}`);
    if (targetView) targetView.classList.add("active");

    const navBtn = document.querySelector(`.nav-item[data-view="${viewId}"]`);
    if (navBtn) navBtn.classList.add("active");

    if (viewId === "analytics") this.renderAnalytics();
    if (viewId === "wrong-questions") this.renderWrongQuestions();
    if (viewId === "revision-centre") this.renderRevisionCentre();
    if (viewId === "bookmarks") this.renderBookmarks();
    if (viewId === "history") this.renderHistory();
    if (viewId === "smart-notes") this.renderNotes();
    if (viewId === "question-bank") this.renderQuestionBank();
  },

  populateDropdowns() {
    const questions = window.APEX_DATA_BANK.questions;
    const pdfs = window.APEX_MANIFEST.pdfs;
    const subjects = [...new Set(questions.map(q => q.subject))];

    const pdfSelects = ["cfgPdfSelect", "qbPdfFilter", "notesPdfFilter"];
    pdfSelects.forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.innerHTML = `<option value="ALL">All Integrated Sources (${pdfs.length})</option>` +
        pdfs.map(p => `<option value="${p.pdfId}">${p.pdfId}: ${p.title}</option>`).join("");
    });

    const subSelects = ["cfgTopicSelect", "qbSubjectFilter"];
    subSelects.forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.innerHTML = `<option value="ALL">All Subjects (${subjects.length})</option>` +
        subjects.map(s => `<option value="${s}">${s}</option>`).join("");
    });
  },

  refreshAllViews() {
    this.updateBadges();
    this.renderDashboard();
    this.renderQuestionBank();
    this.renderNotes();
    this.renderWrongQuestions();
    this.renderRevisionCentre();
    this.renderBookmarks();
    this.renderHistory();
  },

  getDueRevisionIds() {
    const today = new Date().toISOString().split("T")[0];
    return Object.values(this.state.mistakes)
      .filter(m => m.stage < 4 && m.nextReviewDate <= today)
      .map(m => m.qId);
  },

  updateBadges() {
    const totalQ = window.APEX_DATA_BANK.questions.length;
    const realPdfs = window.APEX_MANIFEST.pdfs.filter(p => !p.isSample).length;
    const activeWrong = Object.values(this.state.mistakes).filter(m => m.stage < 4).length;
    const dueCount = this.getDueRevisionIds().length;

    document.getElementById("appVersionBadge").textContent = window.APEX_MANIFEST.appVersion;
    document.getElementById("dbSummaryBadge").textContent = `${realPdfs} PDFs • ${totalQ} Questions Loaded`;
    document.getElementById("navWrongCount").textContent = activeWrong;
    document.getElementById("navDueCount").textContent = dueCount;
    document.getElementById("heroDueCount").textContent = dueCount;
    document.getElementById("navBookmarkCount").textContent = this.state.bookmarks.length;

    document.getElementById("pdfProgressText").textContent = `${realPdfs} / 40 PDFs`;
    document.getElementById("pdfProgressFill").style.width = `${Math.max(2.5, (realPdfs / 40) * 100)}%`;

    document.getElementById("resumeBanner").style.display = this.state.activeSession ? "flex" : "none";
  },

  renderDashboard() {
    const totalQ = window.APEX_DATA_BANK.questions.length;
    const realPdfs = window.APEX_MANIFEST.pdfs.filter(p => !p.isSample).length;
    const statsValues = Object.values(this.state.questionStats);
    const totalAtt = statsValues.reduce((acc, s) => acc + s.attempts, 0);
    const totalCorr = statsValues.reduce((acc, s) => acc + s.correct, 0);
    const accPct = totalAtt ? ((totalCorr / totalAtt) * 100).toFixed(1) : "0.0";

    const activeWeak = Object.values(this.state.mistakes).filter(m => m.stage < 4).length;
    const mastered = Object.values(this.state.mistakes).filter(m => m.stage === 4).length;

    document.getElementById("kpiTotalQ").textContent = totalQ;
    document.getElementById("kpiPdfCount").textContent = `${realPdfs} Real PDFs (${window.APEX_MANIFEST.pdfs.length} Sources)`;
    document.getElementById("kpiAccuracy").textContent = `${accPct}%`;
    document.getElementById("kpiAttempted").textContent = `${totalAtt} Total Question Attempts`;
    document.getElementById("kpiWeakPool").textContent = activeWeak;
    document.getElementById("kpiMastered").textContent = mastered;

    const pdfList = document.getElementById("integratedPdfList");
    pdfList.innerHTML = window.APEX_MANIFEST.pdfs.map(p => `
      <div class="list-item">
        <div>
          <strong>${p.pdfId} — ${p.title}</strong>
          <div class="muted">${p.questionCount} Questions • ${p.noteCount} Notes • Added ${p.integratedDate}</div>
        </div>
        <span class="chip">${p.isSample ? "Sample Data" : "Verified"}</span>
      </div>
    `).join("");
  },

  /* ================= QUIZ & TEST ENGINE ================= */
  startQuickMode(mode) {
    this.selectedMode = mode;
    this.navigate("start-test");
    document.querySelectorAll("#modeTabs .tab-btn").forEach(t => {
      t.classList.toggle("active", t.dataset.mode === mode);
    });
    if (mode === "practice") document.getElementById("cfgInstantExp").checked = true;
    this.launchConfiguredTest();
  },

  launchConfiguredTest() {
    const allQ = [...window.APEX_DATA_BANK.questions];
    const pdfFilter = document.getElementById("cfgPdfSelect").value;
    const topicFilter = document.getElementById("cfgTopicSelect").value;
    const count = Math.max(1, Number(document.getElementById("cfgQuestionCount").value) || 10);
    const durationMin = Math.max(0, Number(document.getElementById("cfgDuration").value) || 0);
    const posMarks = Number(document.getElementById("cfgPosMarks").value) || 2;
    const negMarks = Number(document.getElementById("cfgNegMarks").value) || 0;
    const shuffleQ = document.getElementById("cfgShuffleQ").checked;
    const shuffleOpt = document.getElementById("cfgShuffleOpt").checked;
    const instantExp = document.getElementById("cfgInstantExp").checked || this.selectedMode === "practice";

    let pool = allQ;

    if (this.selectedMode === "pdf" && pdfFilter !== "ALL") {
      pool = pool.filter(q => q.pdfId === pdfFilter);
    } else if (this.selectedMode === "topic" && topicFilter !== "ALL") {
      pool = pool.filter(q => q.subject === topicFilter);
    } else if (this.selectedMode === "mistakes") {
      const activeWrongIds = new Set(Object.values(this.state.mistakes).filter(m => m.stage < 4).map(m => m.qId));
      pool = pool.filter(q => activeWrongIds.has(q.id));
    } else if (this.selectedMode === "revision") {
      const dueIds = new Set(this.getDueRevisionIds());
      pool = pool.filter(q => dueIds.has(q.id));
    } else {
      if (pdfFilter !== "ALL") pool = pool.filter(q => q.pdfId === pdfFilter);
      if (topicFilter !== "ALL") pool = pool.filter(q => q.subject === topicFilter);
    }

    if (!pool.length) {
      this.toast("No questions match this mode/filter right now!");
      return;
    }

    if (shuffleQ || this.selectedMode === "random") {
      pool = this.shuffleArray(pool);
    }

    const selectedQuestions = pool.slice(0, count).map(q => {
      if (!shuffleOpt) return { ...q, displayOptions: [...q.options], mappedCorrect: q.correctIndex };
      const indexed = q.options.map((text, idx) => ({ text, isCorrect: idx === q.correctIndex }));
      const shuffled = this.shuffleArray(indexed);
      return {
        ...q,
        displayOptions: shuffled.map(o => o.text),
        mappedCorrect: shuffled.findIndex(o => o.isCorrect)
      };
    });

    this.state.activeSession = {
      id: "TEST_" + Date.now(),
      mode: this.selectedMode,
      startedAt: Date.now(),
      remainingSec: durationMin > 0 ? durationMin * 60 : null,
      posMarks,
      negMarks,
      instantExp,
      currentIndex: 0,
      questions: selectedQuestions,
      responses: Array(selectedQuestions.length).fill(null),      // selected option index
      statuses: selectedQuestions.map((_, i) => (i === 0 ? "not-ans" : "not-vis")), // ans, not-ans, rev, ans-rev, not-vis
      timeSpent: Array(selectedQuestions.length).fill(0)
    };

    this.saveState();
    this.openExamUI();
  },

  resumeSavedTest() {
    if (!this.state.activeSession) return;
    this.navigate("start-test");
    this.openExamUI();
  },

  openExamUI() {
    document.getElementById("testConfigPanel").style.display = "none";
    document.getElementById("testResultPanel").style.display = "none";
    document.getElementById("activeExamPanel").style.display = "block";

    const sess = this.state.activeSession;
    document.getElementById("examModeBadge").textContent = sess.mode.toUpperCase();
    this.questionStartTime = Date.now();
    this.startExamTimer();
    this.renderCurrentQuestion();
  },

  startExamTimer() {
    clearInterval(this.timerInterval);
    const timerEl = document.getElementById("examTimerDisplay");
    const sess = this.state.activeSession;

    if (sess.remainingSec === null) {
      timerEl.textContent = "⏱ Untimed";
      return;
    }

    const updateDisplay = () => {
      const m = Math.floor(sess.remainingSec / 60);
      const s = sess.remainingSec % 60;
      timerEl.textContent = `⏱ ${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    };

    updateDisplay();
    this.timerInterval = setInterval(() => {
      sess.remainingSec--;
      updateDisplay();
      if (sess.remainingSec % 5 === 0) this.saveState();
      if (sess.remainingSec <= 0) {
        clearInterval(this.timerInterval);
        this.toast("⏰ Time Expired! Submitting test automatically...");
        this.submitTest();
      }
    }, 1000);
  },

  recordTimeOnCurrentQuestion() {
    const sess = this.state.activeSession;
    if (!sess || !this.questionStartTime) return;
    const elapsed = Math.max(1, Math.round((Date.now() - this.questionStartTime) / 1000));
    sess.timeSpent[sess.currentIndex] += elapsed;
    this.questionStartTime = Date.now();
  },

  renderCurrentQuestion() {
    const sess = this.state.activeSession;
    const idx = sess.currentIndex;
    const q = sess.questions[idx];

    if (sess.statuses[idx] === "not-vis") {
      sess.statuses[idx] = "not-ans";
    }

    document.getElementById("examQuestionCounter").textContent = `Question ${idx + 1} of ${sess.questions.length}`;
    document.getElementById("examSourceTag").textContent = ` • ${q.id} (${q.pdfId})`;
    document.getElementById("examProgressFill").style.width = `${((idx + 1) / sess.questions.length) * 100}%`;

    document.getElementById("qSubjectBadge").textContent = q.subject;
    document.getElementById("qTopicBadge").textContent = q.topic;
    document.getElementById("qTextDisplay").textContent = q.question;

    const isBookmarked = this.state.bookmarks.includes(q.id);
    document.getElementById("qBookmarkBtn").textContent = isBookmarked ? "★" : "☆";

    const chosen = sess.responses[idx];
    const letters = ["A", "B", "C", "D"];
    const optContainer = document.getElementById("qOptionsContainer");

    optContainer.innerHTML = q.displayOptions.map((optText, oIdx) => {
      let cls = "option-btn";
      if (chosen === oIdx) {
        cls += " selected";
        if (sess.instantExp) {
          cls += oIdx === q.mappedCorrect ? " correct" : " wrong";
        }
      } else if (sess.instantExp && chosen !== null && oIdx === q.mappedCorrect) {
        cls += " correct";
      }
      return `
        <button class="${cls}" onclick="App.selectOption(${oIdx})">
          <span class="opt-key">${letters[oIdx]}</span>
          <span>${optText}</span>
        </button>
      `;
    }).join("");

    const expBox = document.getElementById("instantExplanationBox");
    if (sess.instantExp && chosen !== null) {
      expBox.style.display = "block";
      expBox.innerHTML = `<strong>Explanation:</strong> ${q.explanation}`;
    } else {
      expBox.style.display = "none";
    }

    document.getElementById("btnPrevQ").disabled = idx === 0;
    document.getElementById("btnNextQ").textContent = idx === sess.questions.length - 1 ? "Save & Review" : "Save & Next →";

    this.renderPalette();
  },

  selectOption(oIdx) {
    const sess = this.state.activeSession;
    const idx = sess.currentIndex;
    sess.responses[idx] = oIdx;
    sess.statuses[idx] = sess.statuses[idx] === "rev" || sess.statuses[idx] === "ans-rev" ? "ans-rev" : "ans";
    this.saveState();
    this.renderCurrentQuestion();
  },

  markForReview() {
    const sess = this.state.activeSession;
    const idx = sess.currentIndex;
    sess.statuses[idx] = sess.responses[idx] !== null ? "ans-rev" : "rev";
    this.saveState();
    this.nextQuestion();
  },

  clearCurrentResponse() {
    const sess = this.state.activeSession;
    const idx = sess.currentIndex;
    sess.responses[idx] = null;
    sess.statuses[idx] = "not-ans";
    this.saveState();
    this.renderCurrentQuestion();
  },

  prevQuestion() {
    const sess = this.state.activeSession;
    if (sess.currentIndex > 0) {
      this.recordTimeOnCurrentQuestion();
      sess.currentIndex--;
      this.renderCurrentQuestion();
    }
  },

  nextQuestion() {
    const sess = this.state.activeSession;
    if (sess.currentIndex < sess.questions.length - 1) {
      this.recordTimeOnCurrentQuestion();
      sess.currentIndex++;
      this.renderCurrentQuestion();
    } else {
      this.toast("Reached last question. Click 'Submit Test' when ready.");
    }
  },

  jumpToQuestion(index) {
    this.recordTimeOnCurrentQuestion();
    this.state.activeSession.currentIndex = index;
    this.renderCurrentQuestion();
  },

  renderPalette() {
    const sess = this.state.activeSession;
    const counts = { ans: 0, "not-ans": 0, rev: 0, "ans-rev": 0, "not-vis": 0 };
    sess.statuses.forEach(st => counts[st]++);

    document.getElementById("cntAns").textContent = counts.ans;
    document.getElementById("cntNotAns").textContent = counts["not-ans"];
    document.getElementById("cntRev").textContent = counts.rev;
    document.getElementById("cntAnsRev").textContent = counts["ans-rev"];
    document.getElementById("cntNotVis").textContent = counts["not-vis"];

    document.getElementById("paletteGrid").innerHTML = sess.statuses.map((st, i) => `
      <button class="pal-btn ${st} ${i === sess.currentIndex ? "current" : ""}" onclick="App.jumpToQuestion(${i})">${i + 1}</button>
    `).join("");
  },

  togglePalette() {
    document.getElementById("questionPalettePanel").scrollIntoView({ behavior: "smooth" });
  },

  toggleCurrentBookmark() {
    const sess = this.state.activeSession;
    const qId = sess.questions[sess.currentIndex].id;
    this.toggleBookmarkById(qId);
    this.renderCurrentQuestion();
  },

  toggleBookmarkById(qId) {
    const idx = this.state.bookmarks.indexOf(qId);
    if (idx === -1) {
      this.state.bookmarks.push(qId);
      this.toast("🔖 Question Bookmarked");
    } else {
      this.state.bookmarks.splice(idx, 1);
      this.toast("Bookmark Removed");
    }
    this.saveState();
  },

  confirmSubmitTest() {
    if (confirm("Are you sure you want to submit the test now?")) {
      this.submitTest();
    }
  },

  submitTest() {
    clearInterval(this.timerInterval);
    this.recordTimeOnCurrentQuestion();
    const sess = this.state.activeSession;
    const today = new Date().toISOString().split("T")[0];

    let correct = 0, wrong = 0, unattempted = 0;
    const breakdown = [];

    sess.questions.forEach((q, i) => {
      const chosen = sess.responses[i];
      const timeSec = sess.timeSpent[i] || 1;

      if (!this.state.questionStats[q.id]) {
        this.state.questionStats[q.id] = { attempts: 0, correct: 0, wrong: 0, totalTimeSec: 0 };
      }
      const qStat = this.state.questionStats[q.id];
      qStat.totalTimeSec += timeSec;

      if (chosen === null) {
        unattempted++;
        breakdown.push({ q, chosen: null, isCorrect: null, timeSec });
      } else if (chosen === q.mappedCorrect) {
        correct++;
        qStat.attempts++;
        qStat.correct++;
        this.updateSrsOnCorrect(q.id, today);
        breakdown.push({ q, chosen, isCorrect: true, timeSec });
      } else {
        wrong++;
        qStat.attempts++;
        qStat.wrong++;
        this.recordMistake(q.id, q.displayOptions[chosen], today);
        breakdown.push({ q, chosen, isCorrect: false, timeSec });
      }
    });
const score = Number(((correct * sess.posMarks) - (wrong * sess.negMarks)).toFixed(2));
    const maxScore = Number((sess.questions.length * sess.posMarks).toFixed(2));
    const attempted = correct + wrong;
    const accuracy = attempted ? Number(((correct / attempted) * 100).toFixed(1)) : 0;
    const totalTimeSec = sess.timeSpent.reduce((a, b) => a + b, 0);

    const report = {
      id: sess.id,
      date: new Date().toLocaleString(),
      isoDate: today,
      mode: sess.mode,
      totalQuestions: sess.questions.length,
      correct,
      wrong,
      unattempted,
      score,
      maxScore,
      accuracy,
      totalTimeSec,
      breakdown
    };

    this.state.attempts.unshift(report);
    this.state.activeSession = null;
    this.saveState();
    this.refreshAllViews();
    this.renderTestReport(report);
  },

  /* ================= SPACED REPETITION ENGINE ================= */
  recordMistake(qId, selectedText, todayStr) {
    const existing = this.state.mistakes[qId];
    if (!existing) {
      this.state.mistakes[qId] = {
        qId,
        wrongCount: 1,
        lastWrongDate: todayStr,
        selectedOption: selectedText,
        stage: 0, // 0: Not Learned (Same day)
        nextReviewDate: todayStr,
        streak: 0
      };
    } else {
      existing.wrongCount++;
      existing.lastWrongDate = todayStr;
      existing.selectedOption = selectedText;
      existing.stage = Math.max(0, existing.stage - 1);
      existing.streak = 0;
      existing.nextReviewDate = todayStr;
    }
  },

  updateSrsOnCorrect(qId, todayStr) {
    const m = this.state.mistakes[qId];
    if (!m) return;
    // A single correct answer advances by 1 stage; requires 4 stage progressions to reach Mastered (stage 4)
    m.streak++;
    m.stage = Math.min(4, m.stage + 1);
    const daysToAdd = SRS_INTERVALS_DAYS[m.stage] || 14;
    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + daysToAdd);
    m.nextReviewDate = nextDate.toISOString().split("T")[0];
  },

  renderTestReport(report) {
    document.getElementById("activeExamPanel").style.display = "none";
    const panel = document.getElementById("testResultPanel");
    panel.style.display = "block";

    panel.innerHTML = `
      <div class="card-header">
        <div>
          <h2>🏆 Test Scorecard & Solution Review</h2>
          <p class="muted">${report.date} • Mode: ${report.mode.toUpperCase()}</p>
        </div>
        <div class="btn-group">
          <button class="btn btn-outline" onclick="window.print()">🖨 Print Report</button>
          <button class="btn btn-primary" onclick="App.closeResultPanel()">New Test</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card"><span class="kpi-label">Net Score</span><strong class="kpi-val">${report.score} / ${report.maxScore}</strong></div>
        <div class="kpi-card"><span class="kpi-label">Accuracy</span><strong class="kpi-val">${report.accuracy}%</strong></div>
        <div class="kpi-card"><span class="kpi-label">Correct / Wrong</span><strong class="kpi-val"><span class="text-success">${report.correct}</span> / <span class="text-danger">${report.wrong}</span></strong></div>
        <div class="kpi-card"><span class="kpi-label">Total Time</span><strong class="kpi-val">${report.totalTimeSec}s</strong></div>
      </div>

      <h3>Detailed Question Analysis</h3>
      <div class="list-stack" style="margin-top:0.75rem;">
        ${report.breakdown.map((item, idx) => `
          <div class="list-item">
            <div style="flex:1;">
              <div style="margin-bottom:0.35rem;">
                <strong>Q${idx + 1}.</strong> ${item.q.question}
              </div>
              <div class="muted">
                Your Answer: <b>${item.chosen !== null ? item.q.displayOptions[item.chosen] : "Unattempted"}</b> |
                Correct Answer: <b class="text-success">${item.q.displayOptions[item.q.mappedCorrect]}</b> (${item.timeSec}s)
              </div>
              <div style="margin-top:0.4rem; font-size:0.88rem;">💡 ${item.q.explanation}</div>
            </div>
            <div>
              ${item.q.relatedNoteId ? `<button class="btn btn-xs btn-outline" onclick="App.openLinkedNote('${item.q.relatedNoteId}')">📝 Open Note</button>` : ""}
            </div>
          </div>
        `).join("")}
      </div>
    `;
  },

  closeResultPanel() {
    document.getElementById("testResultPanel").style.display = "none";
    document.getElementById("testConfigPanel").style.display = "block";
  },

  /* ================= SMART NOTES MODULE ================= */
  toggleNotesOneLiner() {
    this.oneLinerOnly = !this.oneLinerOnly;
    document.getElementById("toggleOneLinerMode").classList.toggle("btn-primary", this.oneLinerOnly);
    this.renderNotes();
  },

  openLinkedNote(noteId) {
    this.navigate("smart-notes");
    setTimeout(() => {
      const el = document.getElementById(`note-${noteId}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.style.outline = "2px solid #d97706";
      }
    }, 150);
  },

  toggleNoteReviewed(noteId) {
    const idx = this.state.reviewedNotes.indexOf(noteId);
    if (idx === -1) this.state.reviewedNotes.push(noteId);
    else this.state.reviewedNotes.splice(idx, 1);
    this.saveState();
    this.renderNotes();
  },

  renderNotes() {
    const query = (document.getElementById("notesSearchInput")?.value || "").toLowerCase();
    const pdfFilter = document.getElementById("notesPdfFilter")?.value || "ALL";
    const catFilter = document.getElementById("notesCategoryFilter")?.value || "ALL";

    const allNotes = window.APEX_DATA_BANK.notes;
    const filtered = allNotes.filter(n => {
      const matchPdf = pdfFilter === "ALL" || n.pdfId === pdfFilter;
      const matchCat = catFilter === "ALL" || n.category === catFilter;
      const blob = `${n.topic} ${n.subject} ${n.oneLiner} ${n.bullets.join(" ")}`.toLowerCase();
      return matchPdf && matchCat && blob.includes(query);
    });

    const revCount = this.state.reviewedNotes.length;
    document.getElementById("notesReadProgress").textContent = `${revCount} / ${allNotes.length} Reviewed`;
    document.getElementById("notesProgressFill").style.width = allNotes.length ? `${(revCount / allNotes.length) * 100}%` : "0%";

    document.getElementById("notesContainer").innerHTML = filtered.map(n => {
      const isReviewed = this.state.reviewedNotes.includes(n.id);
      return `
        <article class="note-card ${isReviewed ? "reviewed" : ""}" id="note-${n.id}">
          <div style="display:flex; justify-content:space-between; gap:0.5rem; align-items:center;">
            <span class="chip">${n.category}</span>
            <small class="muted">${n.pdfId} • ${n.subject}</small>
          </div>
          <h3 style="margin-top:0.5rem;">${n.topic}</h3>
          ${this.oneLinerOnly
            ? `<p style="margin:0.6rem 0; font-weight:600;">⚡ ${n.oneLiner}</p>`
            : `<ul class="note-bullets">${n.bullets.map(b => `<li>${b}</li>`).join("")}</ul>`
          }
          ${n.mnemonic ? `<div class="mnemonic-box"><strong>🧠 Memory Trick:</strong> ${n.mnemonic}</div>` : ""}
          <div style="margin-top:0.75rem; display:flex; justify-content:space-between;">
            <button class="btn btn-xs ${isReviewed ? "btn-primary" : "btn-outline"}" onclick="App.toggleNoteReviewed('${n.id}')">
              ${isReviewed ? "✓ Reviewed" : "Mark Reviewed"}
            </button>
          </div>
        </article>
      `;
    }).join("") || `<p class="muted">No notes match your search filter.</p>`;
  },

  /* ================= WRONG QUESTIONS & SRS ================= */
  renderWrongQuestions() {
    const qMap = new Map(window.APEX_DATA_BANK.questions.map(q => [q.id, q]));
    const activeMistakes = Object.values(this.state.mistakes).filter(m => m.stage < 4);

    document.getElementById("wrongQuestionsContainer").innerHTML = activeMistakes.map(m => {
      const q = qMap.get(m.qId);
      if (!q) return "";
      return `
        <div class="list-item">
          <div style="flex:1;">
            <span class="badge">${SRS_STAGE_LABELS[m.stage]}</span>
            <span class="badge outline">Wrong ${m.wrongCount}x • Due: ${m.nextReviewDate}</span>
            <p style="margin-top:0.4rem; font-weight:600;">${q.question}</p>
            <small class="muted">Last Wrong Choice: <span class="text-danger">${m.selectedOption}</span> • Correct: <span class="text-success">${q.options[q.correctIndex]}</span></small>
          </div>
          ${q.relatedNoteId ? `<button class="btn btn-xs btn-outline" onclick="App.openLinkedNote('${q.relatedNoteId}')">📝 Study Note</button>` : ""}
        </div>
      `;
    }).join("") || `<p class="muted">Zero active wrong questions. Attempt a test to populate smart mistake tracking.</p>`;
  },

  renderRevisionCentre() {
    const allMistakes = Object.values(this.state.mistakes);
    const stageCounts = [0, 0, 0, 0, 0];
    allMistakes.forEach(m => stageCounts[m.stage]++);

    document.getElementById("srsStageSummary").innerHTML = SRS_STAGE_LABELS.map((label, i) => `
      <span class="chip">${label}: <b>${stageCounts[i]}</b></span>
    `).join("");

    const dueIds = new Set(this.getDueRevisionIds());
    const qMap = new Map(window.APEX_DATA_BANK.questions.map(q => [q.id, q]));

    document.getElementById("revisionQueueContainer").innerHTML = [...dueIds].map(id => {
      const q = qMap.get(id);
      const m = this.state.mistakes[id];
      if (!q || !m) return "";
      return `
        <div class="list-item">
          <div>
            <strong>${q.question}</strong>
            <div class="muted">${q.subject} • Stage: ${SRS_STAGE_LABELS[m.stage]} • Interval: +${SRS_INTERVALS_DAYS[m.stage]}d</div>
          </div>
          <span class="badge">Due Today</span>
        </div>
      `;
    }).join("") || `<p class="muted">🎉 All scheduled revisions are up to date!</p>`;
  },

  /* ================= QUESTION BANK, BOOKMARKS & HISTORY ================= */
  renderQuestionBank() {
    const query = (document.getElementById("qbSearchInput")?.value || "").toLowerCase();
    const pdfFilter = document.getElementById("qbPdfFilter")?.value || "ALL";
    const subFilter = document.getElementById("qbSubjectFilter")?.value || "ALL";

    const filtered = window.APEX_DATA_BANK.questions.filter(q => {
      const matchPdf = pdfFilter === "ALL" || q.pdfId === pdfFilter;
      const matchSub = subFilter === "ALL" || q.subject === subFilter;
      const matchText = `${q.id} ${q.question} ${q.topic} ${q.explanation}`.toLowerCase().includes(query);
      return matchPdf && matchSub && matchText;
    });

    document.getElementById("qbCountChip").textContent = `${filtered.length} Questions`;
    document.getElementById("qbListContainer").innerHTML = filtered.map(q => `
      <div class="list-item">
        <div style="flex:1;">
          <small class="muted">${q.id} • ${q.pdfId} • ${q.subject} › ${q.topic}</small>
          <p style="font-weight:600; margin:0.3rem 0;">${q.question}</p>
          <div class="muted">Ans: <b class="text-success">${q.options[q.correctIndex]}</b></div>
        </div>
        <button class="btn btn-xs btn-outline" onclick="App.toggleBookmarkById('${q.id}'); App.renderQuestionBank();">
          ${this.state.bookmarks.includes(q.id) ? "★ Saved" : "☆ Bookmark"}
        </button>
      </div>
    `).join("");
  },

  renderBookmarks() {
    const qMap = new Map(window.APEX_DATA_BANK.questions.map(q => [q.id, q]));
    document.getElementById("bookmarksContainer").innerHTML = this.state.bookmarks.map(id => {
      const q = qMap.get(id);
      if (!q) return "";
      return `
        <div class="list-item">
          <div>
            <strong>${q.question}</strong>
            <div class="muted">Answer: <b class="text-success">${q.options[q.correctIndex]}</b></div>
          </div>
          <button class="btn btn-xs btn-outline" onclick="App.toggleBookmarkById('${id}'); App.renderBookmarks();">Remove</button>
        </div>
      `;
    }).join("") || `<p class="muted">No bookmarked questions yet.</p>`;
  },

  startBookmarkedQuiz() {
    if (!this.state.bookmarks.length) return this.toast("Bookmark some questions first!");
    const qMap = new Map(window.APEX_DATA_BANK.questions.map(q => [q.id, q]));
    const qs = this.state.bookmarks.map(id => qMap.get(id)).filter(Boolean);
    this.state.activeSession = {
      id: "BM_" + Date.now(),
      mode: "bookmarks",
      startedAt: Date.now(),
      remainingSec: null,
      posMarks: 2,
      negMarks: 0.5,
      instantExp: true,
      currentIndex: 0,
      questions: qs.map(q => ({ ...q, displayOptions: [...q.options], mappedCorrect: q.correctIndex })),
      responses: Array(qs.length).fill(null),
      statuses: qs.map((_, i) => (i === 0 ? "not-ans" : "not-vis")),
      timeSpent: Array(qs.length).fill(0)
    };
    this.navigate("start-test");
    this.openExamUI();
  },

  renderHistory() {
    document.getElementById("historyContainer").innerHTML = this.state.attempts.map(a => `
      <div class="list-item">
        <div>
          <strong>${a.mode.toUpperCase()} Test — Score: ${a.score}/${a.maxScore} (${a.accuracy}%)</strong>
          <div class="muted">${a.date} • Correct: ${a.correct} | Wrong: ${a.wrong} | Unattempted: ${a.unattempted}</div>
        </div>
        <span class="chip">${a.totalTimeSec}s</span>
      </div>
    `).join("") || `<p class="muted">No completed tests yet.</p>`;
  },

  /* ================= REAL-TIME ANALYTICS ================= */
  renderAnalytics() {
    const attempts = this.state.attempts;
    const totalTests = attempts.length;
    const totalCorrect = attempts.reduce((s, a) => s + a.correct, 0);
    const totalWrong = attempts.reduce((s, a) => s + a.wrong, 0);
    const totalUnatt = attempts.reduce((s, a) => s + a.unattempted, 0);
    const totalPrepSec = attempts.reduce((s, a) => s + a.totalTimeSec, 0);
    const totalAns = totalCorrect + totalWrong;
    const overallAcc = totalAns ? ((totalCorrect / totalAns) * 100).toFixed(1) : "0.0";
    const avgScore = totalTests ? (attempts.reduce((s, a) => s + a.score, 0) / totalTests).toFixed(2) : "0.00";
    const avgTimePerQ = totalAns ? (totalPrepSec / totalAns).toFixed(1) : "0.0";

    document.getElementById("analyticsKpiGrid").innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Tests Attempted</span><strong class="kpi-val">${totalTests}</strong></div>
      <div class="kpi-card"><span class="kpi-label">Overall Accuracy</span><strong class="kpi-val">${overallAcc}%</strong><span class="kpi-sub">${totalCorrect}C / ${totalWrong}W / ${totalUnatt}U</span></div>
      <div class="kpi-card"><span class="kpi-label">Average Score</span><strong class="kpi-val">${avgScore}</strong></div>
      <div class="kpi-card"><span class="kpi-label">Avg Time / Question</span><strong class="kpi-val">${avgTimePerQ}s</strong><span class="kpi-sub">Total Prep: ${Math.round(totalPrepSec / 60)} mins</span></div>
    `;

    const qMap = new Map(window.APEX_DATA_BANK.questions.map(q => [q.id, q]));
    const subAgg = {};
    const pdfAgg = {};

    Object.entries(this.state.questionStats).forEach(([qId, st]) => {
      const q = qMap.get(qId);
      if (!q || !st.attempts) return;
      subAgg[q.subject] = subAgg[q.subject] || { c: 0, a: 0 };
      subAgg[q.subject].c += st.correct;
      subAgg[q.subject].a += st.attempts;

      pdfAgg[q.pdfId] = pdfAgg[q.pdfId] || { c: 0, a: 0 };
      pdfAgg[q.pdfId].c += st.correct;
      pdfAgg[q.pdfId].a += st.attempts;
    });

    const renderBars = (obj) => Object.entries(obj).map(([k, v]) => {
      const pct = Math.round((v.c / v.a) * 100);
      return `
        <div>
          <div class="progress-label"><span>${k}</span><span>${pct}% (${v.c}/${v.a})</span></div>
          <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
        </div>
      `;
    }).join("") || `<p class="muted">Attempt tests to generate live breakdowns.</p>`;

    document.getElementById("topicAccuracyBars").innerHTML = renderBars(subAgg);
    document.getElementById("pdfAccuracyBars").innerHTML = renderBars(pdfAgg);

    // Slowest Solved Questions
    const slowest = Object.entries(this.state.questionStats)
      .filter(([, st]) => st.attempts > 0)
      .map(([id, st]) => ({ q: qMap.get(id), avgSec: (st.totalTimeSec / st.attempts).toFixed(1) }))
      .filter(x => x.q)
      .sort((a, b) => b.avgSec - a.avgSec)
      .slice(0, 4);

    document.getElementById("slowQuestionsList").innerHTML = slowest.map(s => `
      <div class="list-item"><span>${s.q.question.slice(0, 80)}...</span><span class="chip">${s.avgSec}s avg</span></div>
    `).join("") || `<p class="muted">No timing data yet.</p>`;

    this.drawTrendChart();
  },

  drawTrendChart() {
    const canvas = document.getElementById("trendCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const recent = [...this.state.attempts].slice(0, 10).reverse();
    if (!recent.length) {
      ctx.fillStyle = "#64748b";
      ctx.font = "14px Inter";
      ctx.fillText("Complete at least 1 test to plot accuracy trends.", 20, 110);
      return;
    }

    const pad = 35;
    const w = canvas.width - pad * 2;
    const h = canvas.height - pad * 2;

    ctx.strokeStyle = "#94a3b8";
    ctx.beginPath();
    ctx.moveTo(pad, pad);
    ctx.lineTo(pad, pad + h);
    ctx.lineTo(pad + w, pad + h);
    ctx.stroke();

    ctx.strokeStyle = "#059669";
    ctx.lineWidth = 3;
    ctx.beginPath();
    recent.forEach((att, idx) => {
      const x = pad + (recent.length === 1 ? w / 2 : (idx / (recent.length - 1)) * w);
      const y = pad + h - (att.accuracy / 100) * h;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  },

  /* ================= BACKUP & UTILS ================= */
  exportBackupJSON() {
    const blob = new Blob([JSON.stringify(this.state, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ApexPrep_Backup_${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    this.toast("Backup JSON Downloaded");
  },

  importBackupJSON(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const imported = JSON.parse(e.target.result);
        this.state = { ...this.state, ...imported };
        this.saveState();
        this.refreshAllViews();
        this.toast("Backup Restored Successfully!");
      } catch {
        this.toast("Invalid JSON Backup File");
      }
    };
    reader.readAsText(file);
  },

  resetUserProgress() {
    if (confirm("Reset all test history, wrong questions, and SRS progress?")) {
      localStorage.removeItem(STORAGE_KEY);
      location.reload();
    }
  },

  shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  },

  toast(msg) {
    const container = document.getElementById("toastContainer");
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }
};

document.addEventListener("DOMContentLoaded", () => App.init());