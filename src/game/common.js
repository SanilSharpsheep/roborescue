// Which sensor does which job, whatever order they were tapped in:
// find = the only sensor that can spot this mission's target, so a rule never claims that another one did.
// warn = watches for danger; the first of `warner` that the bot has.
export function sensorJobs(sense, finder = 'echo', warner = ['water', 'heat', 'gas']) {
  return { find: sense.includes(finder) ? finder : undefined, warn: warner.find((s) => s !== finder && sense.includes(s)) };
}
export const fmtTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
