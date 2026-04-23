/* =============================================================================
   PROGRESSION CONFIG — XP values, level curve, and level titles
   Load this before games.js, trivia.js, and profile.js
   ============================================================================= */

const PROGRESSION_CONFIG = {

    // XP awarded per game action
    xp: {
        gameSession:  10,
        personalBest: 25,
        dailyBonus:   15,
        dailySessionXpCap: 50,   // Max XP/day from base game sessions (farming limit).
                                 // Personal best and daily first-play bonuses still award beyond this cap.

        // Thursday Trivia XP (must match values in Supabase trivia functions)
        triviaParticipation: 30,
        triviaPerCorrect:     5
    },

    // XP thresholds per level bracket — matches community.js LEVEL_THRESHOLDS
    // Level is interpolated within each bracket, not stored directly
    levelThresholds: [
        { level: 1,   xp: 0      },
        { level: 10,  xp: 1000    },
        { level: 20,  xp: 2000   },
        { level: 30,  xp: 3500   },
        { level: 40,  xp: 7000   },
        { level: 50,  xp: 12000  },
        { level: 60,  xp: 20000  },
        { level: 70,  xp: 32000  },
        { level: 80,  xp: 50000  },
        { level: 90,  xp: 75000  },
        { level: 99,  xp: 110000 },
        { level: 100, xp: 150000 }
    ],

    // Title displayed on profile at each level milestone
    levelTitles: [
        { min: 1,  title: 'Rookie'   },
        { min: 10, title: 'Prospect' },
        { min: 25, title: 'Starter'  },
        { min: 40, title: 'Veteran'  },
        { min: 55, title: 'All-Star' },
        { min: 70, title: 'Captain'  },
        { min: 80, title: 'MVP'      },
        { min: 90, title: 'Dynasty'  },
        { min: 99, title: 'Legend'   }
    ],

    milestones: [
       { level: 5,   id: 'awoken',      label: 'Awoken'      },
       { level: 10,  id: 'dissenter',   label: 'Dissenter'   },
       { level: 20,  id: 'agitator',    label: 'Agitator'    },
       { level: 35,  id: 'provocateur', label: 'Provocateur' },
       { level: 50,  id: 'zealot',      label: 'Zealot'      },
       { level: 75,  id: 'vanguard',    label: 'Vanguard'    },
       { level: 100, id: 'eternal',     label: 'Eternal'     }
    ]

};

/**
 * Calculates level (1–100) from lifetime XP.
 * Uses the same algorithm as community.js xpToLevel() for consistency.
 */
function xpToLevel(xp) {
    if (!xp || xp <= 0) return 1;
    const t = PROGRESSION_CONFIG.levelThresholds;
    for (let i = 0; i < t.length - 1; i++) {
        if (xp >= t[i].xp && xp < t[i + 1].xp) {
            const progress = (xp - t[i].xp) / (t[i + 1].xp - t[i].xp);
            return Math.floor(t[i].level + progress * (t[i + 1].level - t[i].level));
        }
    }
    return 100;
}

/**
 * Returns the display title for a given level number.
 */
function getLevelTitle(level) {
    const titles = PROGRESSION_CONFIG.levelTitles;
    for (let i = titles.length - 1; i >= 0; i--) {
        if (level >= titles[i].min) return titles[i].title;
    }
    return 'Rookie';
}

// Export globally — used by games.js, trivia.js, and profile.js
window.xpToLevel     = xpToLevel;
window.getLevelTitle = getLevelTitle;

/**
 * Returns all milestones unlocked at or below the given level
 */
function getMilestoneUnlocks(level) {
    return PROGRESSION_CONFIG.milestones.filter(m => level >= m.level);
}

window.getMilestoneUnlocks = getMilestoneUnlocks;
