/* ==========================================
   THE SYSTEM
   PLAYER PROGRESSION ENGINE
   VERSION 1.0
========================================== */


/* 1. SYSTEM CONFIGURATION */

const STORAGE_KEY = "soloLevelingPlayerData";

const ATTRIBUTES = [
    "strength",
    "intelligence",
    "discipline",
    "focus",
    "endurance"
];


/* 2. DAILY QUEST DATABASE */

const QUEST_TEMPLATES = [
    {
        id: "study",
        name: "Complete a study session",
        attribute: "intelligence",
        targets: {
            recovery: "Study for 30 minutes",
            balanced: "Study for 60 minutes",
            challenge: "Study for 90 minutes"
        },
        reward: 25
    },

    {
        id: "exercise",
        name: "Physical training",
        attribute: "strength",
        secondaryAttribute: "endurance",
        targets: {
            recovery: "Exercise for 10 minutes",
            balanced: "Exercise for 25 minutes",
            challenge: "Exercise for 40 minutes"
        },
        reward: 25
    },

    {
        id: "project",
        name: "Build something",
        attribute: "focus",
        targets: {
            recovery: "Work on a project for 15 minutes",
            balanced: "Work on a project for 45 minutes",
            challenge: "Work on a project for 60 minutes"
        },
        reward: 30
    },

    {
        id: "reading",
        name: "Knowledge acquisition",
        attribute: "intelligence",
        targets: {
            recovery: "Read for 5 minutes",
            balanced: "Read for 20 minutes",
            challenge: "Read for 30 minutes"
        },
        reward: 15
    },

    {
        id: "discipline",
        name: "Complete your daily routine",
        attribute: "discipline",
        targets: {
            recovery: "Follow one planned routine",
            balanced: "Complete your planned routine",
            challenge: "Complete your routine without distractions"
        },
        reward: 20
    }
];


/* 3. INITIAL PLAYER DATA */

function createNewPlayer() {

    return {
        level: 1,
        xp: 0,
        totalXP: 0,

        attributes: {
            strength: 5,
            intelligence: 5,
            discipline: 5,
            focus: 5,
            endurance: 5
        },

        completedQuests: [],

        streak: {
            current: 0,
            best: 0,
            lastQualifiedDate: null
        },

        unlockedAchievements: [],
        unlockedSkills: [],
        history: [],
        lastDate: getToday()
    };

}


/* 4. DATE MANAGEMENT */

function getToday() {

    const now = new Date();

    const year = now.getFullYear();

    const month = String(
        now.getMonth() + 1
    ).padStart(2, "0");

    const day = String(
        now.getDate()
    ).padStart(2, "0");

    return `${year}-${month}-${day}`;

}


/* 5. LOAD PLAYER DATA */

function loadPlayer() {

    const fresh = createNewPlayer();

    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (!saved) return fresh;

        const stored = JSON.parse(saved);

        if (!stored || typeof stored !== "object" || Array.isArray(stored)) {
            return fresh;
        }

        const safeNumber = (value, fallback = 0) => {
            const number = Number(value);
            return Number.isFinite(number) ? number : fallback;
        };

        const level = Math.max(1, Math.floor(safeNumber(stored.level, 1)));
        const xp = Math.max(0, safeNumber(stored.xp, 0));

        // Reconstruct lifetime XP for older saves that lack totalXP.
        let reconstructedTotalXP = xp;

        for (let currentLevel = 1; currentLevel < level; currentLevel++) {
            reconstructedTotalXP += getRequiredXP(currentLevel);
        }

        const totalXP =
            stored.totalXP === undefined || stored.totalXP === null
                ? reconstructedTotalXP
                : Math.max(0, safeNumber(stored.totalXP, reconstructedTotalXP));

        const attributes = { ...fresh.attributes };

        ATTRIBUTES.forEach(attribute => {
            const value = safeNumber(
                stored.attributes?.[attribute],
                fresh.attributes[attribute]
            );

            attributes[attribute] = Math.min(100, Math.max(0, value));
        });

        const history = Array.isArray(stored.history)
            ? stored.history
                .filter(day => day && typeof day.date === "string")
                .map(day => ({
                    date: day.date,
                    completed: Math.max(
                        0,
                        Math.floor(safeNumber(day.completed, 0))
                    ),
                    total: Math.max(
                        0,
                        Math.floor(safeNumber(day.total, QUEST_TEMPLATES.length))
                    ),
                    qualified: Boolean(day.qualified)
                }))
                .filter(day => /^\d{4}-\d{2}-\d{2}$/.test(day.date))
                .slice(-365)
            : [];

        const storedStreak =
            stored.streak && typeof stored.streak === "object"
                ? stored.streak
                : {};

        const validIds = list =>
            Array.isArray(list)
                ? [...new Set(list.filter(id => typeof id === "string"))]
                : [];

        const validQuestIds = Array.isArray(stored.completedQuests)
            ? [
                ...new Set(
                    stored.completedQuests.filter(
                        id => QUEST_TEMPLATES.some(q => q.id === id)
                    )
                )
            ]
            : [];

        return {
            ...fresh,
            ...stored,

            level,
            xp,
            totalXP,
            attributes,

            completedQuests: validQuestIds,

            streak: {
                current: Math.max(
                    0,
                    Math.floor(safeNumber(storedStreak.current, 0))
                ),

                best: Math.max(
                    0,
                    Math.floor(safeNumber(storedStreak.best, 0))
                ),

                lastQualifiedDate:
                    typeof storedStreak.lastQualifiedDate === "string"
                        ? storedStreak.lastQualifiedDate
                        : null
            },

            unlockedAchievements: validIds(stored.unlockedAchievements),
            unlockedSkills: validIds(stored.unlockedSkills),

            history,

            lastDate:
                typeof stored.lastDate === "string" &&
                /^\d{4}-\d{2}-\d{2}$/.test(stored.lastDate)
                    ? stored.lastDate
                    : getToday()
        };

    } catch (error) {

        // Preserve unreadable saved data in a backup before falling back.
        try {
            const raw = localStorage.getItem(STORAGE_KEY);

            if (raw) {
                localStorage.setItem(
                    `${STORAGE_KEY}_backup_${getToday()}`,
                    raw
                );
            }

        } catch (backupError) {
            console.error("PLAYER BACKUP ERROR:", backupError);
        }

        console.error("PLAYER DATA ERROR:", error);

        return fresh;
    }

}


let player = loadPlayer();


/* 6. SAVE PLAYER DATA */

function savePlayer() {

    try {

        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(player)
        );

    } catch (error) {

        console.error("SAVE ERROR:", error);

        notify("Unable to save player data.");

    }

}


/* 7. DAILY RESET AND HISTORY */


/* ==========================================
   STREAK ENGINE
========================================== */

function handleNewDay() {

    const today = getToday();

    if (player.lastDate === today) return;

    if (player.lastDate) {

        const completed = player.completedQuests.length;
        const qualified = completed >= 3;

        // Avoid recording the same date more than once.
        const alreadyRecorded = player.history.some(
            day => day.date === player.lastDate
        );

        if (!alreadyRecorded) {

            player.history.push({
                date: player.lastDate,
                completed,
                total: QUEST_TEMPLATES.length,
                qualified
            });

        }

        player.history = player.history.slice(-365);

        const previousDate = new Date(
            `${player.lastDate}T12:00:00`
        );

        previousDate.setDate(previousDate.getDate() + 1);

        const nextDateAfterLast = [
            previousDate.getFullYear(),
            String(previousDate.getMonth() + 1).padStart(2, "0"),
            String(previousDate.getDate()).padStart(2, "0")
        ].join("-");

        // Continue only if the saved date was yesterday.
        if (qualified && nextDateAfterLast === today) {

            player.streak.current += 1;
            player.streak.lastQualifiedDate = player.lastDate;

        } else {

            player.streak.current = 0;
            player.streak.lastQualifiedDate = null;

        }

        player.streak.best = Math.max(
            player.streak.best,
            player.streak.current
        );

    }

    player.completedQuests = [];
    player.lastDate = today;

    savePlayer();

}


/* ==========================================
   ACHIEVEMENT ENGINE
========================================== */

const ACHIEVEMENTS = [

    {
        id: "first_blood",
        name: "FIRST BLOOD",
        icon: "⚔️",
        description: "Complete your first quest.",
        condition: () =>
            getTotalCompletedQuests() >= 1
    },

    {
        id: "getting_stronger",
        name: "GETTING STRONGER",
        icon: "💪",
        description: "Reach Player Level 5.",
        condition: () =>
            player.level >= 5
    },

    {
        id: "unstoppable",
        name: "UNSTOPPABLE",
        icon: "🔥",
        description: "Reach a 7-day streak.",
        condition: () =>
            getLiveStreak() >= 7
    },

    {
        id: "dedicated_hunter",
        name: "DEDICATED HUNTER",
        icon: "🏆",
        description: "Complete 50 quests.",
        condition: () =>
            getTotalCompletedQuests() >= 50
    },

    {
        id: "awakening",
        name: "AWAKENING",
        icon: "🌌",
        description: "Reach Player Level 10.",
        condition: () =>
            player.level >= 10
    }

];


/* ==========================================
   SKILL UNLOCK ENGINE
========================================== */

const SKILLS = [

    {
        id: "iron_body",
        name: "IRON BODY",
        icon: "🛡️",
        attribute: "strength",
        required: 10,
        description: "Unlock the Iron Body milestone."
    },

    {
        id: "scholars_mind",
        name: "SCHOLAR'S MIND",
        icon: "🧠",
        attribute: "intelligence",
        required: 10,
        description: "Unlock the Scholar's Mind milestone."
    },

    {
        id: "absolute_focus",
        name: "ABSOLUTE FOCUS",
        icon: "🎯",
        attribute: "focus",
        required: 10,
        description: "Unlock the Absolute Focus milestone."
    },

    {
        id: "unbreakable_will",
        name: "UNBREAKABLE WILL",
        icon: "🔥",
        attribute: "discipline",
        required: 10,
        description: "Unlock the Unbreakable Will milestone."
    },

    {
        id: "endless_drive",
        name: "ENDLESS DRIVE",
        icon: "⚡",
        attribute: "endurance",
        required: 10,
        description: "Unlock the Endless Drive milestone."
    },

    {
        id: "iron_body_advanced",
        name: "IRON BODY II",
        icon: "⚔️",
        attribute: "strength",
        required: 20,
        description: "Advanced strength milestone."
    },

    {
        id: "scholars_mind_advanced",
        name: "SCHOLAR'S MIND II",
        icon: "📚",
        attribute: "intelligence",
        required: 20,
        description: "Advanced intelligence milestone."
    }

];


/* CHECK SKILL UNLOCKS */

function checkSkillUnlocks() {

    SKILLS.forEach(skill => {

        const value = player.attributes[skill.attribute];

        if (
            value >= skill.required &&
            !player.unlockedSkills.includes(skill.id)
        ) {

            player.unlockedSkills.push(skill.id);

            notify(
                "NEW SKILL UNLOCKED: " + skill.name
            );

        }

    });

    savePlayer();

}


/* DISPLAY SKILLS */

function renderSkills() {

    const container = document.getElementById("skillList");

    if (!container) return;

    container.innerHTML = "";

    SKILLS.forEach(skill => {

        const unlocked = player.unlockedSkills.includes(skill.id);

        const currentValue = player.attributes[skill.attribute];

        const card = document.createElement("div");

        card.className =
            "skill-card" + (unlocked ? " unlocked" : "");

        card.innerHTML = `
            <div class="skill-icon">
                ${skill.icon}
            </div>

            <h3>${skill.name}</h3>

            <p>${skill.description}</p>

            <p>
                ${skill.attribute.toUpperCase()}:
                ${currentValue}/${skill.required}
            </p>

            <span class="skill-status">
                ${unlocked ? "UNLOCKED" : "LOCKED"}
            </span>
        `;

        container.appendChild(card);

    });

}


/* CHECK ACHIEVEMENTS */

function checkAchievements() {

    ACHIEVEMENTS.forEach(achievement => {

        const alreadyUnlocked =
            player.unlockedAchievements.includes(achievement.id);

        if (!alreadyUnlocked && achievement.condition()) {

            player.unlockedAchievements.push(achievement.id);

            notify(
                "ACHIEVEMENT UNLOCKED: " + achievement.name
            );

        }

    });

    savePlayer();

}


/* DISPLAY ACHIEVEMENTS */

function renderAchievements() {

    const container =
        document.getElementById("achievementList");

    const counter =
        document.getElementById("achievementCount");

    if (!container || !counter) return;

    container.innerHTML = "";

    ACHIEVEMENTS.forEach(achievement => {

        const unlocked =
            player.unlockedAchievements.includes(achievement.id);

        const card = document.createElement("div");

        card.className =
            "achievement-card" + (unlocked ? " unlocked" : "");

        card.innerHTML = `
            <div class="achievement-icon">
                ${achievement.icon}
            </div>

            <h3>${achievement.name}</h3>

            <p>${achievement.description}</p>

            <span class="achievement-status">
                ${unlocked ? "UNLOCKED" : "LOCKED"}
            </span>
        `;

        container.appendChild(card);

    });

    counter.textContent =
        player.unlockedAchievements.length +
        " / " + ACHIEVEMENTS.length +
        " UNLOCKED";

}


/* LIVE STREAK DISPLAY */

function getLiveStreak() {

    const todayCompleted = player.completedQuests.length;

    const qualifiedToday = todayCompleted >= 3;

    return player.streak.current + (qualifiedToday ? 1 : 0);

}


/* RENDER STREAK */

function renderStreak() {

    const current =
        document.getElementById("currentStreak");

    const best =
        document.getElementById("bestStreak");

    const message =
        document.getElementById("streakMessage");

    if (!current || !best || !message) return;

    const liveStreak = getLiveStreak();

    current.textContent = liveStreak + " DAYS";
    best.textContent = player.streak.best;

    const completed = player.completedQuests.length;

    if (completed >= 3) {

        message.textContent =
            "STREAK SECURED! Daily requirement completed.";

    } else {

        message.textContent =
            "Complete " + (3 - completed) +
            " more quests to secure today's streak.";

    }

}


/* 8. ADAPTIVE DIFFICULTY ENGINE */

function getDifficulty() {

    const recentHistory = player.history.slice(-7);

    if (recentHistory.length === 0) {
        return "balanced";
    }

    const totalCompleted = recentHistory.reduce(
        (sum, day) => sum + day.completed,
        0
    );

    const totalQuests = recentHistory.reduce(
        (sum, day) => sum + day.total,
        0
    );

    const performance =
        totalQuests > 0
            ? totalCompleted / totalQuests
            : 0;

    if (performance >= 0.80) {
        return "challenge";
    }

    if (performance < 0.40) {
        return "recovery";
    }

    return "balanced";

}


/* 9. GENERATE DAILY QUESTS */

function generateQuests() {

    const difficulty = getDifficulty();

    return QUEST_TEMPLATES.map(quest => {

        return {
            ...quest,
            target: quest.targets[difficulty],
            difficulty
        };

    });

}


let dailyQuests = generateQuests();


/* 10. EXPERIENCE REQUIREMENT */

function getRequiredXP(level) {

    return 100 + (level - 1) * 50;

}
/* 11. XP REWARD SYSTEM */

function awardXP(amount) {

    player.xp += amount;
    player.totalXP += amount;

    let leveledUp = false;

    while (
        player.xp >= getRequiredXP(player.level)
    ) {

        player.xp -= getRequiredXP(player.level);

        player.level++;

        leveledUp = true;

    }

    if (leveledUp) {

        notify(
            "LEVEL UP! You have reached Level " +
            player.level
        );

    }

    savePlayer();

    renderPlayer();

}


/* 12. ATTRIBUTE UPGRADE */

function upgradeAttribute(attribute) {

    if (
        ATTRIBUTES.includes(attribute) &&
        player.attributes[attribute] < 100
    ) {

        player.attributes[attribute]++;

    }

}


/* 13. QUEST COMPLETION */

/* ==========================================
   UPDATED QUEST COMPLETION ENGINE
========================================== */

function completeQuest(questId) {

    if (
        player.completedQuests.includes(questId)
    ) {
        return;
    }

    const quest = dailyQuests.find(
        item => item.id === questId
    );

    if (!quest) {
        return;
    }

    player.completedQuests.push(questId);

    upgradeAttribute(quest.attribute);

    // Physical training develops both strength and endurance.
    if (quest.secondaryAttribute) {
        upgradeAttribute(quest.secondaryAttribute);
    }

    const difficultyMultiplier = {
        recovery: 0.8,
        balanced: 1,
        challenge: 1.25
    };

    const earnedXP = Math.round(
        quest.reward *
        difficultyMultiplier[quest.difficulty]
    );

    awardXP(earnedXP);

    // Save the best streak as soon as today's requirement is reached.
    if (player.completedQuests.length >= 3) {

        player.streak.best = Math.max(
            player.streak.best,
            getLiveStreak()
        );

    }

    checkAchievements();

    checkSkillUnlocks();

    notify(
        "QUEST COMPLETE! +" + earnedXP + " XP"
    );

    savePlayer();

    renderPlayer();

    renderQuests();

    renderStreak();

    renderAchievements();

    renderSkills();

}


/* 14. NOTIFICATION ENGINE */

function notify(message) {

    const notification =
        document.getElementById("notificationText");

    if (notification) {
        notification.textContent = message;
    }

}


/* 15. PLAYER RANK SYSTEM */

function getRank(level) {

    if (level >= 50) return "S";
    if (level >= 35) return "A";
    if (level >= 25) return "B";
    if (level >= 15) return "C";
    if (level >= 8) return "D";

    return "E";

}


/* ==========================================
   PHASE 2 — PLAYER PROFILE ENGINE
========================================== */


/* 1. PLAYER TITLE SYSTEM */

function getPlayerTitle(level) {

    if (level >= 50) return "THE ASCENDANT";
    if (level >= 35) return "ELITE HUNTER";
    if (level >= 25) return "MASTER HUNTER";
    if (level >= 15) return "RISING HUNTER";
    if (level >= 8) return "DISCIPLINED HUNTER";

    return "THE AWAKENED";

}


/* 2. LIFETIME QUEST STATISTICS */

function getTotalCompletedQuests() {

    const historicalQuests =
        player.history.reduce(
            (total, day) => total + day.completed,
            0
        );

    const todayQuests =
        player.completedQuests.length;

    return historicalQuests + todayQuests;

}


/* 3. ATTRIBUTE PROGRESS BARS */

function renderAttributeBars() {

    const container =
        document.getElementById("attributeBars");

    if (!container) return;

    container.innerHTML = "";

    ATTRIBUTES.forEach(attribute => {

        const value =
            player.attributes[attribute];

        const percentage = Math.min(
            Math.max(value, 0),
            100
        );

        const item =
            document.createElement("div");

        item.className =
            "attribute-progress-item";

        const header =
            document.createElement("div");

        header.className =
            "attribute-progress-header";

        const name =
            document.createElement("span");

        name.textContent =
            attribute.toUpperCase();

        const score =
            document.createElement("span");

        score.textContent =
            value + " / 100";

        const track =
            document.createElement("div");

        track.className =
            "attribute-progress-track";

        const fill =
            document.createElement("div");

        fill.className =
            "attribute-progress-fill";

        fill.style.width =
            percentage + "%";

        header.appendChild(name);

        header.appendChild(score);

        track.appendChild(fill);

        item.appendChild(header);

        item.appendChild(track);

        container.appendChild(item);

    });

}


/* 4. COMPLETE PLAYER PROFILE */

function renderProfile() {

    const setText = (id, value) => {

        const element = document.getElementById(id);

        if (element) {
            element.textContent = value;
        }

    };

    setText("profileRank", getRank(player.level));

    setText(
        "totalXP",
        player.totalXP.toLocaleString("en-IN")
    );

    setText(
        "totalQuests",
        getTotalCompletedQuests().toLocaleString("en-IN")
    );

    setText("profileLevel", player.level);

    setText(
        "playerTitle",
        getPlayerTitle(player.level)
    );

    renderAttributeBars();

}


/* 16. RENDER PLAYER STATUS */

function renderPlayer() {

    const levelElement =
        document.getElementById("playerLevel");

    if (levelElement) {
        levelElement.textContent = player.level;
    }

    const requiredXP = getRequiredXP(player.level);

    const xpTextElement =
        document.getElementById("xpText");

    if (xpTextElement) {
        xpTextElement.textContent =
            `${player.xp} / ${requiredXP} XP`;
    }

    const percentage = Math.min(
        (player.xp / requiredXP) * 100,
        100
    );

    const xpProgressElement =
        document.getElementById("xpProgress");

    if (xpProgressElement) {
        xpProgressElement.style.width =
            percentage + "%";
    }

    const rankElement =
        document.querySelector(".player-rank");

    if (rankElement) {

        rankElement.textContent =
            "CURRENT RANK: " + getRank(player.level);

    }

    const modeLabel =
        document.querySelector(".xp-message");

    if (modeLabel) {

        modeLabel.textContent =
            "ADAPTIVE MODE: " +
            getDifficulty().toUpperCase();

    }

    ATTRIBUTES.forEach(attribute => {

        const attributeElement =
            document.getElementById(attribute);

        if (attributeElement) {

            attributeElement.textContent =
                player.attributes[attribute];

        }

    });

    // Update the player development profile.
    renderProfile();

}


/* 17. RENDER DAILY QUESTS */

function renderQuests() {

    const container =
        document.getElementById("dailyQuestList");

    if (!container) return;

    container.innerHTML = "";

    dailyQuests.forEach(quest => {

        const completed =
            player.completedQuests.includes(quest.id);

        const card =
            document.createElement("div");

        card.className =
            "quest-card" +
            (completed ? " completed" : "");

        const info =
            document.createElement("div");

        info.className = "quest-info";

        const checkbox =
            document.createElement("input");

        checkbox.type = "checkbox";

        checkbox.className = "quest-checkbox";

        checkbox.checked = completed;

        checkbox.disabled = completed;

        checkbox.addEventListener(
            "change",
            () => completeQuest(quest.id)
        );

        const name =
            document.createElement("span");

        name.className = "quest-name";

        name.textContent = quest.target;

        const reward =
            document.createElement("span");

        reward.className = "quest-reward";

        reward.textContent =
            "+" + Math.round(
                quest.reward *
                ({
                    recovery: 0.8,
                    balanced: 1,
                    challenge: 1.25
                }[quest.difficulty])
            ) + " XP";

        info.appendChild(checkbox);

        info.appendChild(name);

        card.appendChild(info);

        card.appendChild(reward);

        container.appendChild(card);

    });


    const completedCount =
        player.completedQuests.length;

    const totalCount =
        dailyQuests.length;

    const percentage = Math.round(
        (completedCount / totalCount) * 100
    );

    const questCountElement =
        document.getElementById("questCount");

    if (questCountElement) {

        questCountElement.textContent =
            `${completedCount} / ${totalCount}`;

    }

    const completionElement =
        document.getElementById("completionPercent");

    if (completionElement) {

        completionElement.textContent =
            percentage + "%";

    }

}


/* 18. NAVIGATION PLACEHOLDERS */

document.querySelectorAll(".nav-item").forEach(button => {

    button.addEventListener("click", () => {

        document.querySelectorAll(".nav-item").forEach(item => {

            item.classList.remove("active");

        });

        button.classList.add("active");

        const page = button.dataset.page;

        if (page === "dashboard") {

            notify(
                "PLAYER STATUS: SYSTEM ACTIVE"
            );

        } else if (page === "quests") {

            notify(
                "QUEST CENTER: DAILY QUESTS ACTIVE"
            );

        } else {

            notify(
                "PLAYER PROFILE: " +
                "LEVEL " + player.level
            );

        }

    });

});


/* 19. SYSTEM INITIALIZATION */


/* ==========================================
   SYSTEM INITIALIZATION — PHASE 2.2
========================================== */

function initializeSystem() {

    handleNewDay();

    dailyQuests = generateQuests();

    checkAchievements();

    checkSkillUnlocks();

    renderPlayer();

    renderQuests();

    renderStreak();

    renderAchievements();

    renderSkills();

    savePlayer();

    notify(
        "WELCOME BACK, PLAYER. ALL SYSTEMS ONLINE."
    );

    console.log(
        "THE SYSTEM INITIALIZED SUCCESSFULLY"
    );

    console.log(
        "PLAYER DATA:",
        player
    );

    console.log(
        "CURRENT DIFFICULTY:",
        getDifficulty()
    );

    console.log(
        "STREAK:",
        player.streak
    );

    console.log(
        "ACHIEVEMENTS:",
        player.unlockedAchievements
    );

    console.log(
        "SKILLS:",
        player.unlockedSkills
    );

}


/* 20. START SYSTEM */

initializeSystem();