---
title: SINBOUND:Rise Or Rot
author: Sho
date: 30-09-2026
description: A dark fantasy, pixel-art, metal/grunge/goth themed gym and calorie tracker mobile app built with Expo + React Native.
---

# SINBOUND: Rise Or Rot

A cursed fitness tracker for the kid in the back of class drawing skulls, listening to metal, and treating the gym like a dungeon raid. Dark fantasy + pixel art + rock/grunge/goth aesthetic.

[TOC]

## 1. Project Overview

### Core Idea
A personal-use, free, solo-built mobile app that combines workout tracking, calorie/macro tracking, weight tracking, and heavy gamification — all wrapped in a dark fantasy RPG metal aesthetic.

### Target Platform
- **Mobile app** (iOS + Android via Expo)
- **Metric units only**
- **Offline-first** with local SQLite storage

### MVP Features
- Workout tracker with sets, reps, weight, rest timer, templates
- Workout history calendar
- Calorie and macro tracker (manual + Open Food Facts API)
- TDEE-based goals with cut / maintain / bulk options
- Science-based macro methods
- Weight tracker with trend chart
- Dashboard with charts
- Gamification: XP, levels, streaks, achievements, quests, muscle levels

---

## 2. Tech Stack

| Layer | Choice |
|-------|--------|
| Framework | Expo + React Native |
| Language | TypeScript |
| Navigation | Expo Router |
| Local Database | expo-sqlite |
| Charts | react-native-gifted-charts |
| State Management | Zustand |
| Date Utilities | date-fns |
| HTTP Client | Built-in `fetch` |
| Icons | Lucide React Native + custom pixel SVG |
| Fonts | New Rocker, Press Start 2P, Inter |
| Haptics | expo-haptics |

---

## 3. Design System

### Color Palette

#### Base
| Token | Hex | Usage |
|-------|-----|-------|
| `void-black` | `#080808` | Primary background |
| `dungeon-grey` | `#121212` | Surface / cards |
| `stone-grey` | `#1E1E1E` | Elevated cards, inputs |
| `bone-white` | `#E8E4D9` | Primary text |
| `ash-grey` | `#8A8A8A` | Secondary text |
| `tomb-grey` | `#4A4A4A` | Borders, dividers |

#### Accents
| Token | Hex | Usage |
|-------|-----|-------|
| `blood-red` | `#DC2626` | PRs, intensity, primary action |
| `toxic-green` | `#84CC16` | Success, gains, XP, protein |
| `void-purple` | `#A855F7` | Quests, fat macro |
| `cyan-rune` | `#06B6D4` | Info, rest, carbs |
| `rust-orange` | `#EA580C` | Calories, streaks |
| `sulfur-yellow` | `#FACC15` | Fats, highlights |
| `hot-pink` | `#EC4899` | Rare rewards |

### Typography
| Use | Font |
|-----|------|
| Headers / titles | New Rocker |
| Pixel UI labels | Press Start 2P |
| Body / numbers | Inter / JetBrains Mono |
| Handwritten accents | Caveat / Permanent Marker |

### Spacing
Base unit: `8px`
- `xs`: 4px
- `sm`: 8px
- `md`: 16px
- `lg`: 24px
- `xl`: 32px
- `xxl`: 48px

### Effects
- CRT scanlines (subtle)
- Glow pulse on XP/streak
- Screen shake on PR / level up
- Particle sparks on achievements
- Pixel press animations on buttons

---

## 4. Gamification System

### Main Character Level Titles
| Level | Title |
|-------|-------|
| 1 | Roadkill |
| 2 | Carrion |
| 3 | Headbanger |
| 4 | Mosher |
| 5 | Shredder |
| 6 | Warmonger |
| 7 | Deathbringer |
| 8 | Doom Herald |
| 9 | Blood God |
| 10 | Eternal Tormentor |

### Muscle Level Titles
| Level | Title |
|-------|-------|
| 1 | Maggotborn |
| 2 | Imp |
| 3 | Wretch |
| 4 | Ghoul |
| 5 | Fiend |
| 6 | Abomination |
| 7 | Soulflayer |
| 8 | Blood Lord |
| 9 | Archfiend |
| 10 | Eldritch Tyrant |

### Activity Rank Titles
| Rank | Title |
|------|-------|
| Base | Damned |
| Tier 1 | Acolyte |
| Tier 2 | Cultist |
| Tier 3 | Ritualist |
| Tier 4 | Blood Priest |
| Tier 5 | High Inquisitor |
| Tier 6 | Grand Harbinger |

### XP Sources
| Action | XP |
|--------|-----|
| Complete a workout | +50 |
| Log a meal | +10 |
| Hit calorie goal | +20 |
| Hit protein goal | +20 |
| Log weight | +10 |
| New PR | +30 |
| 7-day streak | +50 |
| Complete a quest | +30 |

---

## 5. Muscle Level System

### Muscle Groups
| Muscle | Level Multiplier | Color |
|--------|-----------------|-------|
| Chest | 1.0x | Blood red |
| Back | 1.2x | Void purple |
| Legs | 1.5x | Rust orange |
| Shoulders | 0.7x | Cyan rune |
| Arms | 0.6x | Toxic green |
| Core | 0.4x | Sulfur yellow |

### Level Thresholds (1RM / bodyweight × muscle multiplier)
| Level | Ratio |
|-------|-------|
| 1 | 0.00x |
| 2 | 0.25x |
| 3 | 0.50x |
| 4 | 0.75x |
| 5 | 1.00x |
| 6 | 1.25x |
| 7 | 1.50x |
| 8 | 1.75x |
| 9 | 2.00x |
| 10 | 2.50x |

### 1RM Formula
Use **Brzycki**:
```
1RM = weight_kg / (1.0278 - 0.0278 × reps)
```

### Main Level
```
Main Level = rounded average of all muscle levels
```

### Unholy Seal
A donut/pie chart showing muscle levels. Each slice = one muscle group. Center shows main level + title.

---

## 6. Navigation & Screens

### Bottom Tabs
| Tab | Name | Icon Theme |
|-----|------|------------|
| Home | Lair | Castle / skull |
| Workout | Raid | Crossed axes / dumbbell |
| Nutrition | Feast | Meat / apple with horns |
| Progress | Grimoire | Spellbook / chart |
| Profile | Avatar | Skeleton portrait |

### Core Screens
#### Lair
- `lair.tsx` — Dashboard
- `add-weight.tsx` — Quick weigh-in

#### Raid
- `raid.tsx` — Workout hub
- `workout/active.tsx` — Active workout
- `workout/summary.tsx` — Post-workout recap
- `workout/templates/create.tsx` — Create template
- `workout/templates/[id].tsx` — Template detail
- `workout/exercises/index.tsx` — Exercise library
- `workout/exercises/[id].tsx` — Exercise detail + chart
- `workout/history/[date].tsx` — Workout history detail

#### Feast
- `feast.tsx` — Nutrition hub
- `nutrition/add.tsx` — Add food (search/manual)
- `nutrition/food/[id].tsx` — Food detail
- `nutrition/meal/[id].tsx` — Meal detail
- `nutrition/goals.tsx` — Nutrition goals

#### Grimoire
- `grimoire.tsx` — Progress hub
- `progress/weight.tsx` — Weight chart
- `progress/calories.tsx` — Calorie chart
- `progress/macros.tsx` — Macro chart
- `progress/exercise/[id].tsx` — Exercise progress
- `progress/unholy-seal.tsx` — Muscle level sigil
- `progress/calendar.tsx` — Workout calendar
- `progress/history/[date].tsx` — Workout history detail
- `progress/prs.tsx` — PR list

#### Avatar
- `avatar.tsx` — Profile
- `profile/achievements.tsx` — Trophies of the Damned
- `profile/quests.tsx` — Blood Contracts
- `profile/settings.tsx` — Settings
- `profile/goals.tsx` — Goal setup
- `profile/macro-method.tsx` — Macro method
- `profile/export.tsx` — Data export

#### Onboarding
- `onboarding.tsx` — First-time setup
- `index.tsx` — Splash / redirect

---

## 7. TDEE & Macro Calculation

### Step 1: BMR (Mifflin-St Jeor)
**Male:**
```
BMR = 10 × weight_kg + 6.25 × height_cm - 5 × age + 5
```

**Female:**
```
BMR = 10 × weight_kg + 6.25 × height_cm - 5 × age - 161
```

### Step 2: TDEE
| Activity Level | Multiplier |
|----------------|------------|
| Sedentary | 1.2 |
| Lightly active | 1.375 |
| Moderately active | 1.55 |
| Very active | 1.725 |
| Super active | 1.9 |

```
TDEE = BMR × activity_multiplier
```

### Step 3: Goal Adjustment
| Goal | Calorie Adjustment |
|------|-------------------|
| Cutting | TDEE - 300 to 500 kcal |
| Maintenance | TDEE |
| Bulking | TDEE + 200 to 500 kcal |

### Step 4: Protein Targets
| Goal | Protein g/kg |
|------|--------------|
| Cutting | 2.3–2.5 |
| Maintenance | 1.8–2.2 |
| Bulking | 1.6–2.2 |

### Step 5: Fat Floor
```
fat_g = 0.8–1.0 g/kg bodyweight
```

### Step 6: Carbs Fill Remainder
```
carbs_calories = total_calories - protein_calories - fat_calories
carbs_g = carbs_calories / 4
```

### Macro Methods
| Method | Use Case |
|--------|----------|
| Balanced | Default |
| High Protein | Cutting / recomp |
| High Carb | Bulking / high volume |
| Moderate Fat | Hormone focus |
| Low Carb | Keto preference |
| Custom | User-defined |

---

## 8. Database Schema

### user_profile
```sql
CREATE TABLE user_profile (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT,
  gender TEXT CHECK(gender IN ('male', 'female')),
  birth_date TEXT,
  height_cm REAL,
  current_weight_kg REAL,
  activity_level TEXT,
  goal TEXT,
  macro_method TEXT,
  tdee_kcal REAL,
  calorie_target_kcal REAL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
```

### user_goals
```sql
CREATE TABLE user_goals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER DEFAULT 1,
  calorie_target_kcal REAL NOT NULL,
  protein_g REAL NOT NULL,
  carbs_g REAL NOT NULL,
  fats_g REAL NOT NULL,
  is_active INTEGER DEFAULT 1,
  effective_date TEXT DEFAULT CURRENT_TIMESTAMP
);
```

### workout_sessions
```sql
CREATE TABLE workout_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER DEFAULT 1,
  name TEXT NOT NULL,
  template_id INTEGER,
  date TEXT NOT NULL,
  start_time TEXT,
  end_time TEXT,
  duration_seconds INTEGER,
  total_volume REAL,
  total_sets INTEGER DEFAULT 0,
  notes TEXT,
  xp_earned INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
```

### workout_templates
```sql
CREATE TABLE workout_templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER DEFAULT 1,
  name TEXT NOT NULL,
  description TEXT,
  muscle_groups TEXT,
  is_active INTEGER DEFAULT 1,
  sort_order INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE template_exercises (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  template_id INTEGER NOT NULL,
  exercise_id INTEGER NOT NULL,
  sets INTEGER DEFAULT 3,
  reps TEXT,
  rest_seconds INTEGER DEFAULT 90,
  sort_order INTEGER DEFAULT 0
);
```

### exercises
```sql
CREATE TABLE exercises (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT,
  muscle_group TEXT,
  equipment TEXT,
  instructions TEXT,
  is_custom INTEGER DEFAULT 0,
  created_by_user_id INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
```

### workout_sets
```sql
CREATE TABLE workout_sets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workout_session_id INTEGER NOT NULL,
  exercise_id INTEGER NOT NULL,
  set_number INTEGER NOT NULL,
  weight_kg REAL,
  reps INTEGER,
  rpe INTEGER CHECK(rpe BETWEEN 1 AND 10),
  is_warmup INTEGER DEFAULT 0,
  is_pr INTEGER DEFAULT 0,
  volume REAL GENERATED ALWAYS AS (weight_kg * reps) STORED,
  completed_at TEXT
);
```

### foods
```sql
CREATE TABLE foods (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  brand TEXT,
  barcode TEXT,
  source TEXT,
  serving_size_g REAL,
  calories_per_100g REAL NOT NULL,
  protein_per_100g REAL NOT NULL,
  carbs_per_100g REAL NOT NULL,
  fats_per_100g REAL NOT NULL,
  is_custom INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
```

### food_entries
```sql
CREATE TABLE food_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER DEFAULT 1,
  food_id INTEGER,
  date TEXT NOT NULL,
  meal_type TEXT,
  name TEXT,
  quantity_g REAL NOT NULL,
  calories_kcal REAL NOT NULL,
  protein_g REAL NOT NULL,
  carbs_g REAL NOT NULL,
  fats_g REAL NOT NULL,
  logged_at TEXT DEFAULT CURRENT_TIMESTAMP
);
```

### weight_logs
```sql
CREATE TABLE weight_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER DEFAULT 1,
  weight_kg REAL NOT NULL,
  date TEXT NOT NULL,
  logged_at TEXT DEFAULT CURRENT_TIMESTAMP
);
```

### muscle_groups
```sql
CREATE TABLE muscle_groups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  level_multiplier REAL NOT NULL,
  icon TEXT
);
```

### muscle_group_exercises
```sql
CREATE TABLE muscle_group_exercises (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  muscle_group_id INTEGER NOT NULL,
  exercise_id INTEGER NOT NULL,
  contribution_weight REAL DEFAULT 1.0
);
```

### muscle_levels
```sql
CREATE TABLE muscle_levels (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER DEFAULT 1,
  muscle_group_id INTEGER NOT NULL,
  level INTEGER DEFAULT 1,
  estimated_1rm REAL DEFAULT 0,
  ratio_to_bodyweight REAL DEFAULT 0,
  calculated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
```

### user_progress
```sql
CREATE TABLE user_progress (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER DEFAULT 1,
  total_xp INTEGER DEFAULT 0,
  activity_xp INTEGER DEFAULT 0,
  activity_rank TEXT DEFAULT 'Damned',
  current_level INTEGER DEFAULT 1,
  main_level_title TEXT DEFAULT 'Roadkill',
  workout_streak INTEGER DEFAULT 0,
  logging_streak INTEGER DEFAULT 0,
  last_workout_date TEXT,
  last_log_date TEXT
);
```

### achievements
```sql
CREATE TABLE achievements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT,
  condition_type TEXT,
  condition_value INTEGER,
  xp_reward INTEGER DEFAULT 0
);

CREATE TABLE user_achievements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER DEFAULT 1,
  achievement_id INTEGER NOT NULL,
  unlocked_at TEXT DEFAULT CURRENT_TIMESTAMP
);
```

### quests
```sql
CREATE TABLE quests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT,
  quest_type TEXT,
  condition_type TEXT,
  condition_value INTEGER,
  xp_reward INTEGER DEFAULT 0
);

CREATE TABLE user_quests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER DEFAULT 1,
  quest_id INTEGER NOT NULL,
  target_date TEXT,
  completed INTEGER DEFAULT 0,
  completed_at TEXT
);
```

---

## 9. Project Setup Steps

### Step 1: Initialize
```bash
npx create-expo-app sinbound-rise-or-rot --template blank-typescript
cd sinbound-rise-or-rot
```

### Step 2: Install Dependencies
```bash
npx expo install expo-router react-native-safe-area-context react-native-screens react-native-web @react-navigation/native
npx expo install expo-sqlite
npx expo install expo-font
npx expo install react-native-gifted-charts react-native-svg
npx expo install expo-haptics
npm install lucide-react-native zustand date-fns
```

### Step 3: Download Fonts
Place these in `assets/fonts/`:
- `NewRocker-Regular.ttf`
- `PressStart2P-Regular.ttf`
- `Inter-Regular.ttf`

### Step 4: Configure `app.json`
```json
{
  "expo": {
    "name": "SINBOUND: Rise Or Rot",
    "slug": "sinbound-rise-or-rot",
    "version": "1.0.0",
    "orientation": "portrait",
    "userInterfaceStyle": "dark",
    "splash": {
      "backgroundColor": "#080808"
    },
    "assetBundlePatterns": ["**/*"],
    "plugins": [
      "expo-router",
      [
        "expo-font",
        {
          "fonts": [
            "./assets/fonts/NewRocker-Regular.ttf",
            "./assets/fonts/PressStart2P-Regular.ttf",
            "./assets/fonts/Inter-Regular.ttf"
          ]
        }
      ]
    ]
  }
}
```

### Step 5: Configure `babel.config.js`
```js
module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
  };
};
```

### Step 6: Start Dev Server
```bash
npx expo start
```

---

## 10. Build Phases

### Phase 1: Foundation
1. Project setup + fonts + theme tokens
2. SQLite schema + migrations
3. Onboarding flow
4. Profile + TDEE calculation

### Phase 2: Core Tracking
5. Workout logging (active workout, sets, rest timer)
6. Exercise library + templates
7. Nutrition logging (manual + Open Food Facts)
8. Weight logging

### Phase 3: Charts + Gamification
9. Weight, calorie, macro charts
10. Workout calendar + history
11. Muscle levels + Unholy Seal
12. XP, levels, quests, achievements

### Phase 4: Polish
13. Animations, haptics, sound
14. Settings, data export
15. App icon, splash screen, store assets

---

## 11. Flavor Text Examples

| Situation | Text |
|-----------|------|
| Start workout | "Descend into the Raid Pit" |
| Rest timer | "Recover your cursed flesh" |
| PR hit | "A SOUL HAS BEEN CLAIMED. NEW RECORD." |
| Workout complete | "The raid is done. The iron is sated." |
| Calorie goal hit | "Your feast has pleased the Blood God." |
| Streak broken | "The flame dies. The abyss remembers." |
| Weak muscle warning | "Your Legs rot in filth. The Maggotborn must ascend." |

---

## 12. Open Questions / Future Ideas

- Add sound effects? (guitar riff on PR, gong on level up)
- Social features? (share sigil, battle friends)
- Wearable integration? (Apple Health, Google Fit)
- Backup/sync? (Supabase later)
- More macro methods? (carb cycling, intermittent fasting presets)
- Custom themes? (different unholy factions)
