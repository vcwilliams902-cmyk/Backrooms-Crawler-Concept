# PURE D6: SYSTEM REFERENCE SHEET
**Core Requirement:** Three six-sided dice (`3d6`) per player. No other polyhedrals.

---

## 1. CORE RESOLUTION
* **Standard Check:** Roll `2d6 + Stat Modifier + Proficiency` (if trained). Meet or beat the Target Number (DC) or Armor Class (AC).
* **Modifiers:** Stats range from **-1 to +3**. Proficiency scales from **+1 to +3**.
* **Advantage:** Roll `3d6`, **drop the lowest die**.
* **Disadvantage:** Roll `3d6`, **drop the highest die**.
* **Criticals & Fumbles:** Natural **12** (Boxcars) is an automatic Critical Hit. Natural **2** (Snake Eyes) is an automatic Fumble.
* **Doubles Proc:** Any matching pair on `2d6` (1-in-6 chance) triggers special weapon or spell **`[Tag]`** effects, even on non-crit hits.

| Difficulty (DC) | Target | Armor Tier | AC Formula |
| :--- | :---: | :--- | :---: |
| **Easy** | 6 | **Unarmored** | `7 + Agility` |
| **Medium** | 8 | **Light Armor** | `8 + Agility` |
| **Hard** | 10 | **Medium Armor** | `11` |
| **Very Hard** | 12 | **Heavy Armor** | `13` |
| **Legendary** | 14 | **Shield** | `+1 AC` |

---

## 2. DAMAGE & WEAPON TIERS
Every weapon deals **`1d6 + Tier Modifier`** (minimum 1 damage). Do not add extra dice for weapon size; scale using tags instead.

* **`[Light]` (`1d6 - 1`):** Daggers, holdout blasters, brass knuckles.
* **`[Standard]` (`1d6`):** Shortswords, spears, handguns, clubs.
* **`[Martial]` (`1d6 + 1`):** Longswords, battleaxes, standard rifles.
* **`[Heavy]` (`1d6 + 2`):** Claymores, shotguns, heavy crossbows.
* **`[Massive]` (`1d6 + 3`):** Greataxes, railguns, zweihanders.

*Critical Hits:* Double the flat modifier or roll damage with Advantage (`2d6`, keep highest).

---

## 3. MODULAR ITEM & EFFECT TAGS
Items, spells, and abilities are defined entirely by combining a Base Tier with functional tags:

* **`[Finesse]`:** Use Agility instead of Might for attack and damage rolls.
* **`[Two-Handed]`:** Requires two hands; grants Advantage on damage rolls (`2d6`, keep highest).
* **`[Versatile]`:** May be wielded two-handed to increase damage by `+1`.
* **`[Ranged: Close/Far]`:** Attacks at distance; suffers Disadvantage if an enemy is in melee reach.
* **`[Reach]`:** Strike targets 1 tile/zone away without entering melee.
* **`[Piercing X]`:** Ignores `X` points of target AC.
* **`[Ammo / Reload]`:** Must spend an action to reload after firing—or runs dry on natural **Snake Eyes (`2`)** or **Doubles**.
* **`[Brutal]`:** On **Doubles**, deal `+1d6` bonus damage or knock the target prone.
* **`[Elemental / Burn]`:** On **Doubles**, apply a ticking status condition (e.g., *Burning 1*, *Shocked*).

### Sample Data-Driven Gear
* **Dagger:** `[Light] [Finesse] [Thrown]` — `1d6 - 1`
* **Longsword:** `[Martial] [Versatile]` — `1d6 + 1` *(or `+2` two-handed)*
* **Heavy Crossbow:** `[Heavy] [Ranged: Far] [Piercing 1] [Reload]` — `1d6 + 2`
* **Laser Pistol:** `[Standard] [Ranged: Close] [Finesse] [Energy] [Ammo]` — `1d6`

---

## 4. HIT POINTS & SPELL SCALING
All Characters start with 10 + Class Bonus HP. After which HP is rolled upon level up.
* **Hit Points per Level:** Roll `1d6 + Class Bonus` at each level up:
  * **Fragile (Mage):** `1d6`
  * **Skirmisher (Rogue/Cleric):** `1d6 + 1`
  * **Warrior (Fighter/Paladin):** `1d6 + 2`
  * **Juggernaut (Barbarian):** `1d6 + 3`
* **Spells & Abilities:** Follow the exact same tier math. Cantrips start at `[Light]` (`1d6 - 1`) and scale up one tier every few levels, while heavy area spells cap at `3d6 + Flat Bonus` to keep dice counts low.
