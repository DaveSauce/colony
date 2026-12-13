// Relationship-stakes experiment (written before these knobs became the defaults; 'baseline' now means today's defaults): npx tsx experiments/stakes.ts [config]. Compares players under tuning variants.
import { defaultContent } from "../src/content";
import { withOverrides } from "../src/core/content";
import { playRun } from "../src/runner/game";
const base = defaultContent();
/** Harsh + teamwork: the relationship rules kept after the first experiment. */
const HT = { "teamwork.bonus": 0.25, "teamwork.bondMin": 3, "cold-shoulder.factor": 0.6, "fight.benchDays": 3, "refuse.at": 7 };
const configs: Record<string, Record<string, number>> = {
  baseline: {},
  teamwork: { "teamwork.bonus": 0.25, "teamwork.bondMin": 3 },
  harsh: { "cold-shoulder.factor": 0.6, "fight.benchDays": 3, "refuse.at": 7 },
  jobs: { ...HT, "job-fit.liked": 0.25, "job-fit.disliked": -0.25 },
  jobsStrain: { ...HT, "job-fit.liked": 0.25, "job-fit.disliked": -0.25, "strain-liked-job.amt": 0.5, "strain-disliked-job.amt": 1.5 },
  longJobs: { ...HT, "end-check.barnWood": 300, "job-fit.liked": 0.25, "job-fit.disliked": -0.25 },
  longJobsStrain: { ...HT, "end-check.barnWood": 300, "job-fit.liked": 0.25, "job-fit.disliked": -0.25, "strain-liked-job.amt": 0.5, "strain-disliked-job.amt": 1.5 },
  long: { "end-check.barnWood": 300 },
  longBoth: { "end-check.barnWood": 300, "teamwork.bonus": 0.25, "teamwork.bondMin": 3, "cold-shoulder.factor": 0.6, "fight.benchDays": 3, "refuse.at": 7 },
  both: { "teamwork.bonus": 0.25, "teamwork.bondMin": 3, "cold-shoulder.factor": 0.6, "fight.benchDays": 3, "refuse.at": 7 },
};
const only = process.argv[2];
const N = 400;
for (const [name, o] of Object.entries(configs)) {
  if (only && name !== only) continue;
  const c = withOverrides(base, o);
  for (const player of ["idle", "static", "detective", "oracle"] as const) {
    let complaints = 0;
    let barn = 0,
      perished = 0,
      score = 0,
      day = 0,
      fights = 0,
      refuse = 0,
      cold = 0;
    for (let s = 0; s < N; s++) {
      const { summary } = playRun({ scenario: "standard", cast: "random", player }, s, c);
      if (summary.ended === "barn") {
        barn++;
        day += summary.day;
      }
      if (summary.ended === "perished") perished++;
      score += summary.score;
      fights += summary.counts.fight ?? 0;
      refuse += summary.counts.refuse ?? 0;
      cold += summary.counts.cold ?? 0;
      complaints += (summary.counts.complaint ?? 0) + (summary.counts.disobey ?? 0);
    }
    const pc = (x: number) => ((100 * x) / N).toFixed(1).padStart(5);
    console.log(
      `${name.padEnd(9)} ${player.padEnd(10)} barn ${pc(barn)}%  perished ${pc(perished)}%  score ${(score / N).toFixed(0).padStart(4)}  timeout ${pc(N - barn - perished)}%  barn-day ${(day / Math.max(1, barn)).toFixed(0)}  fights/run ${(fights / N).toFixed(2)}  refusals/run ${(refuse / N).toFixed(2)}  complaints/run ${(complaints / N).toFixed(2)}  cold/run ${(cold / N).toFixed(0)}`,
    );
  }
}
