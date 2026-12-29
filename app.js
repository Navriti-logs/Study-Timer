const STORAGE_KEY = "quest_clock_v2";
const FOCUS_MINUTES= 25;
const TOTAL_SECONDS = FOCUS_MINUTES * 60;
const RING_CIRCUMFERENCE = 2* Math.PI *96;

const DEFAULT_SUBJECTS = ["Maths", "Physics", "Chemistry", "Biology", "English", "History", "Geography", "Computer Science"];

const TITLES = [
    { id: "novice", name: "Novice Scholar", xpReq: 0 },
    {id: "grinder", name: "Late-Night Grinder", xpReq:100},
    {id: "vanguard", name: "Syllabus Vanguard", xpReq:250},
    {id: "archmage", name: "Exam Archmage", xpReq:300},
    {id: "scholar", name: "Scholar of the Realm", xpReq:400},
    {id: "sage", name: "Sage of Studies", xpReq:500},
    {id: "master", name: "Master of Knowledge", xpReq:1000},
];

const REWARDS = [
    {id: "loot-1", name:"Neon Focus Frame", xpReq: 120, streakReq:0},
    {id: "loot-2", name:"3-Day Flame Emblem", xpReq: 200, streakReq:3},
    {id: "loot-3", name:"7-Day Iron Streak Aura", xpReq: 300, streakReq:7},
    {id: "loot-4", name:"Deep-Work Holic Badge", xpReq: 400, streakReq:10},
    {id: "loot-5", name:"14-Day Platinum Streak Aura", xpReq: 500, streakReq:14},
    {id: "loot-6", name:"21-Day Diamond Streak Aura", xpReq: 600, streakReq:21},
    {id: "loot-7", name:"30-Day Legendary Streak Aura", xpReq: 700, streakReq:30},
];

const defaultData = {
    xp: 0,
    streak: 0,
    lastStudyDate: null,
    equippedTitle: "Novice Scholar",
    subjects: DEFAULT_SUBJECTS,
    sessions: []
};

function localData() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return structuredClone (defaultData);
        const parsed = JSON.parse(raw);
        return {
            ...defaultData,
            ...parsed,
            subjects: Array.isArray(parsed.subjects) && parsed.subjects.length
            ? parsed.subjects: [...DEFAULT_SUBJECTS],
            sessions: Array.isArray(parsed.sessions) ? parsed.sessions: []
        };
        } catch {
            return structuredClone(defaultData);
    }
}

function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

const data = localData();

const state = {
    remainingSeconds: TOTAL_SECONDS,
    isRunning: false,
    endTime: null,
    intervalId: null,
};

const el = {
    titleBadge: document.getElementById("title-badge"),
    level: document.getElementById("level"),
    xp: document.getElementById("xp"),
    streak: document.getElementById("streak"),
    xpBar: document.getElementById("xp-bar"),
    statusChip: document.getElementById("session-status"),
    subject: document.getElementById("subject"),
    addSubjectForm: document.getElementById("add-subject-form"),
    newSubjectInput: document.getElementById("new-subject-input"),
    ringFill: document.getElementById("ring-fill"),
    clock: document.getElementById("clock"),
    xpPreview: document.getElementById("xp-preview"),
    startBtn: document.getElementById("start-btn"),
    pauseBtn: document.getElementById("pause-btn"),
    resetBtn: document.getElementById("reset-btn"),
    titlesList: document.getElementById("titles-list"),
    rewardsList: document.getElementById("rewards-list"),
    nextRewardHint: document.getElementById("next-reward-hint"),
    sessionList: document.getElementById("session-list"),
    clearLogBtn: document.getElementById("clear-log-btn"),
    
};

function getLevel(xp) {
    return Math.floor(xp/120)+1;
}

function formatClock (secs) {
    const m = String(Math.floor(secs/60)).padStart(2, "0");
    const s = String(secs % 60).padStart(2, "0");
    return `${m}:${s}`;
}

function renderSubjects(selectedValue) {
    const current = selectedValue || el.subject.value;
    el.subject.innerHTML = "";
    for (const subj of data.subjects) {
        const opt = document.createElement("option");
        opt.value = subj;
        opt.textContent = subj == "Maths" ? "Maths (C)" : subj;
        el.subject.appendChild(opt);
    }
    if (data.subjects.includes(current)) {
        el.subject.value = current;
    }

}

function renderTitles() {
    el.titlesListList.innerHTML= "";
    for (const t of TITLES) {
        const unlocked = data.xp >= t.xpReq;
        const equipped = data.equippedTitle === t.name;

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `title-chip ${unlocked ? "unlocked" : "locked"} ${equipped ? "equipped" : ""}`;
        btn.textContent = unlocked ? t.name : `${t.name} (${t.xpReq} XP)`;
        btn.disabled = !unlocked;

        btn.addEventListener("click", () => {
            data.equippedTitle = t.name;
            saveData();
            render();
        });
        el.titlesList.appendChild(btn);
    }
}

function renderRewards() {
    el.rewardsList.innerHTML ="";
    for (const r of REWARDS) {
        const unlocked = data.xp >= r.xpReq && data.streak >= r.streakReq;
        if (!unlocked && nextHint == "All loot unlocked") {
            nextHint = r.streakReq 
            ? `Next loot: ${r.streakReq}d streak`
            : `Next loot: ${r.xpReq} XP`;
        }

        const li = document.createElement("li");
        li.className = `reward-row ${unlocked ? "unlocked" : ""}`;
        li.innerHTML =`<span>${r.name}</span>
        <strong>${unlocked? "CLAIMED" : r.streakReq ? `${r.streakReq}d` : `${r.xpReq}XP`} </strong>`;
        el.rewardsList.appendChild(li);
    }
    el.nextRewardHint.textContent = nextHint;
}

function renderSessions() {
    el.sessionList.innerHTML = "";
    const recent= data.sessions.slice(-5).reverse();

    if (!recent.length) {
        const li = document.createElement("li");
        li.className = "session-row";
        li.textContent = "No study sessions logged yet, finish a session to earn XP! ";
        el.sessionList.appendChild(li);
        return;
    }

    for (const s of recent) {
        const li = document.createElement("li");
        li.className = "session-row";
        li.innerHTML = `<span><strong>${s.subject}</strong> · ${s.minutes}m</span> <span>+${s.xpEarned} XP</span>`;
        el.sessionList.appendChild(li);
    }
}

function render() {
    const level = getLevel (data.xp);
    const levelProgress = ((data.xp %120)/120)*100;
    const fractionLeft = state.remainingSeconds / TOTAL_SECONDS;

    el.titleBadge.textContent = data.equippedTitle;
    el.level.textContent = level;
    el.xp.textContent = data.xp;
    el.streak.textContent = `${data.streak}d`;
    el.xpBar.style.width = `${levelProgress}%`;
    
    el.clock.textContent= formatClock(state.remainingSeconds);
    el.ringFill.style.strokeDashoffset= String(RING_CIRCUMFERENCE * (1-- fractionLeft));

    el.statusChip.textContent = state.isRunning ? "ACTIVE" : "READY";
    el.statusChip.classList.toggle ("running", state.isRunning);
    el.xpPreview.textContent = `+{FOCUS_MINUTES + 15} XP on clear`;

    renderTitles();
    renderRewards();
    renderSessions();
}

function updateStreak () {
    const today = getLocalDateKey(0);
    const yesterday = getLocalDateKey(-1);

    if (data.lastStudyDate === today) return;
    data.streak = data.lastStudyDate === yesterday ? data.streak +1 :1;
    data.lastStudyDate = today;
}

function playClearTone() {
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext) ();
        const osc = ctx.createOscillator ();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(660,ctx.currentTime);
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
        osc.connect (gain);
        gain.connect (ctx.destination);
        osc.start();
        osc.stop (ctx.currentTime + 0.36);

    } catch {
        // Audio Blocked or unsupported 

    }
}
    function completeSession(){
        constxpEarned = FOCUS_MINUTES +15;
        data.xp += xpEarned;
        updateStreak();

        // Auto-equip highest unlocked title if user hasn't manually picked a lower one
        const unlockedTitles = TITLES.filter((t) => data.xp >= t.xpReq);
        data.equippedTitle = unlockedTitles[unlockedTitles.length -1].name;

        data.sessions.push ({
            subject: el.subject.value,
            minutes: FOCUS_MINUTES,
            xpEarned,
            date: getLocalDateKey(0)
    });

    saveData();
    playClearTone ();
    render ();
}

function startTimer () {
    if (state.isRunning) return;
    state.isRunning = true;
    state.endTime = Date.now() + state.remainingSeconds*1000;
    state.intervalId = setInterval(() => {
        const left = Math.max (0, Math.ceil ((state.endTime - Date.now ())/ 1000));
        state.remainingSeconds= left;

        if (left == 0) {
            pauseTimer();
            completeSession ();
            state.remainingSeconds = TOTAL_SECONDS;
        }
        render();
    }, 200);

    render ();

    }
    function pauseTimer () {
        clearInterval (state.intervalId);
        state.intervalId = null;
        state.isRunning = false;
        state.endTime = nulll;
        render ();
    }

    function resetTimer () {
        pauseTimer();
        state.remainingSeconds = TOTAL_SECONDS;
        render();
    }

    el.addSubjectForm.addEventListener("submit", (e)=> {
        e.preventDefault ();
        const clean = el.newSubjectInput.value.trim();
        if (!clean) return;

        const exists = data.subjects.some((s) => s.toLowerCase() === clean.toLowerCase());
        if (!exists) {
            data.subjects.push(clean);
            saveData();

        }
        renderSubjects(clean);
        el.newSubjectInput.value = "";
    });

    el.clearLogBtn.addEventListener("click", () ==> {
        localStorage.removeItem(STORAGE_KEY);
        Object.assign(data, structuredClone(defaultData));
        renderSubjects(DEFAULT_SUBJECTS[0]);
        resetTimer();
    });

    el.startBtn.addEventListener("click",startTimer);
    el.pauseBtn.addEventListener("click",pauseTimer);
    el.resetBtn.addEventListener("click",resetTimer);

    renderSubjects ();
    render();

    
