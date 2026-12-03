// China country kit: bamboo forest, rice terraces, karst river, old town.
// Pandas, cranes, camels, rabbits; lantern nights, round-table feasts, the
// old stone wall, and a warm two-handed tea welcome at the border.
import type { CountryKit } from '../kit-types.ts';
import { cnLand } from './cn-land.ts';
import {
  diversityCaravan, languagesMarket, welcomeKarst, welcomePandas,
} from './cn-a.ts';
import {
  foodFeast, traditionsDragon, traditionsLanterns,
} from './cn-b.ts';
import { historyArmy, historyWall } from './cn-e.ts';
import {
  geniusRail, geniusSeismo, todayIce, todaySolar,
} from './cn-c.ts';
import {
  beliefsTeacher, hospitalityPanda, hospitalityTea, worldMoon,
} from './cn-d.ts';
import { cnBorder } from './cn-border.ts';

export const kit: CountryKit = {
  iso: 'CN',
  land: {
    sky: cnLand.sky,
    ground: cnLand.ground,
    road: cnLand.road,
    flora: cnLand.flora,
    horizon: cnLand.horizon,
  },
  scenes: {
    welcome: [welcomePandas, welcomeKarst],
    languages: [languagesMarket],
    diversity: [diversityCaravan],
    traditions: [traditionsLanterns, traditionsDragon],
    food: [foodFeast],
    history: [historyWall, historyArmy],
    genius: [geniusSeismo, geniusRail],
    today: [todayIce, todaySolar],
    world: [worldMoon],
    beliefs: [beliefsTeacher],
    hospitality: [hospitalityTea, hospitalityPanda],
  },
  border: cnBorder,
};
