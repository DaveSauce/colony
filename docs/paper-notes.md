# Paper Notes (transcribed)

Transcribed from handwritten notebook pages. Unclear readings were resolved with the author. All lists are incomplete. "The List" and "The List… Continued" are topics to explore, not commitments. `<Character>` is a first pass at the schema.

## The List

**Column 1**
- Attributes (fixed)
- Skills
- Relationships
- Clan (late game)
- Skill level base
  - Different generations have different skill floors
- Death
- Adversaries — how cozy?
- Start — select tech
- End game — does it? Tech maxout
- Restricted ~~access~~ graphics
- War
- Animals
- Food preservation
- Happiness + its effect on productivity + relationships + crime
- Crime + punishment
- Store → Bucks
- Villain mode
- Flotsam
- Pests
- Character passion

**Column 2**
- Government
- Make it tethical — "tech" + "ethics" (Silicon Valley joke): not unethically addictive, no harm to players, but still monetized
- Art + music
- Day / night
- Disease + medicine
- Age
- Professional lineage
- Environmental impact
- Water quality → drought
- Updates + how they impact game play
- Trade — with who?
- Religion as a threat to player authority
- Birth control / eugenics
- Hobbies
- Favorite foods
- Nutrient tracker

> **Boxed rule:** No tree that is less than 10 deep.

## The List… Continued

- Weather
- Seasons
- Health system
- Injury + disability
- Random occurrence
- Multiplayer
- Character-to-player notification system
- Property ownership
- Bathroom technology
- Zoom
- How much farming detail
- Character satisfaction
- Character movement (routing)
- Entropy
- Forestry

**Technical**
- Platform
- React Native?
- Zoom
- How many characters per page?
- Tiles

## Industry
- Fishing
- Lumber / Timber
- Farming
- Mining
- Refining
- Academia
- Hunting

## Terrain
- Sub-terrain affects crops
- Loamy
- Acidic
- Clay
- Forest
- Ocean

## Academia
- Engineering → unlock tools for all categories
- Art
- Art history
- Geology
  - Soil identification
  - Mining → ores
  - Ore refinement
  - Smelting new ore
  - Coal
  - Oil
- Agriculture
  - Botany
    - New plants
    - Harvest wild plants
  - Improve existing plant lines
  - Brackish water / clean
  - Pest resistance

## Justice
- Exile → starts rival clan
- Prison → expensive
- Death → sadness
- Therapy → expensive, fear — some characters feel shame about therapy

## Skills
- Gemcutting
- Mining → tunneling
- Geologist
- Soil identification
- Engineering
- Scholar
- Construction
- Botany
- Animal husbandry
- Cooking

## Mining Technology
- Smelting
- Pick + shovel
- Carts
- Explosives
- Scree (byproduct)

## Starting Equipment
- Cows
- Chickens
- Salt
- Mining equipment
- Fishing poles
- Seeds
- Bucks — money; how it works is undecided. Possible "store" where the player buys upgrades (monetization path)
- Tents

## Fishing Technology
- Pole + line
- Nets
- Boats of various sizes
- Fish tanks
- Crab pots
- Spear fishing
- Night fishing
- Snorkel
- Scuba

## Religion Ideas
**Categories**
- Days off
- Diet restrictions
- Unable to do some tasks

**Examples**
- No Wednesdays or Tuesdays
- Can't eat yellow
- Can't mine
- Must sleep outside
- Freezes water for religious practice

## Questions
- Can you plant trees or crops?
- Do they age = die?
- Can they murder each other?
- Can they do extra work / favors?
- Can they cook?
- Can they adopt animals = pets?
- Could they gain disabilities?
- Do they ever need to do maintenance, like for glasses?
- Do they have holidays, maybe extra for religions?
- Do they use the bathroom?
- Where do they use the bathroom?
- Do their children age?
- Maternity leave?

## Schema

**Schema** (purpose unclear — author doesn't recall)
- Name
- Menu
- Prerequisite

**`<Character>`**
- Name
- Age
- Gender
- Sexuality
- Children
- Relationships
- Natural lifespan
- Favorite foods
- Hobbies
- Profile image
- Sprite group
- Skills
- Abilities
- Trade
- Criminal history
- Position
- Task
- Last meal
- Hunger
- Starvation
- Bladder
- Satisfaction
- Destination
- Movement modifier
- Attractiveness
- Attractiveness modifier
- Religion
- Fervor

**`<Terrain>`**
- Position
- Type
- Moisture
- Plants

**`<TerrainType>`**
- Type
- Movement modifier
- Wet movement modifier
- Stability modifier
- Acidity
- Absorption

**`<Plants>`**
- Name
- Yield
- Drought yield
- Target pH
