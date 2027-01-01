// Money. Every rule that earns or spends rupees lives here, without rendering, so tools/economy.mjs can play through it and time the progress.
// The shape: coins on the road are the wage, tricks reward style, new ground rewards progress, medals and jobs give a reason to go back.
import { STAGES } from './stages.js';
import { PARTS, UPGRADES, upCost } from './parts.js';
const r10 = v => Math.round(v / 10) * 10;

// ---- What a run pays ------------------------------------------------------------------
export const MEDALS = [['summit', 'Summit', 'Reach the top', 90], ['rival', 'Rival', 'Reach the top first', 70], ['whole', 'In one piece', 'Reach the top without losing a part', 110]]; // id, name, how, pay in coins of that stage
/** r: { coins, tricks, dist, old, summit, beat, whole, medals, daily }. Returns the lines for the results screen, the total and the new medals. */
export function payout(st, r) {
  const c = st.coin, rows = [['Coins picked up', r.coins]], fresh = Math.max(0, r.dist - r.old); if (r.tricks) rows.push(['Tricks', r.tricks]);
  const way = Math.round(r.dist * c / (r.cargo ? 10 : 25)); if (way) rows.push([r.cargo ? 'Distance, with cargo' : 'Distance', way]); if (fresh > 5) rows.push([`New ground, ${Math.round(fresh).toLocaleString('en-IN')} m`, r10(fresh * c / 12)]);
  let won = 0; const names = []; let prize = 0; if (r.summit) { rows.push(['Summit', r10(25 * c)]); MEDALS.forEach(([id, n, , pay], i) => { const got = id === 'summit' || id === 'rival' && r.beat || id === 'whole' && r.whole; if (got && !(r.medals >> i & 1)) { won |= 1 << i; names.push(n); prize += pay * c; } }); if (won) rows.push([names.length > 1 ? `${names.length} medals` : `Medal: ${names[0]}`, prize, 1]); }
  if (r.daily) rows.push(['First run today, double', r.coins + way, 1]); return { rows, won, total: rows.reduce((a, q) => a + q[1], 0) };
}
export const today = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

// ---- Jobs: three at a time, each finished job brings a harder one of its kind later ------------------------------------------
// one: must happen within a single run. pay is in coins of the best stage that is open, so old jobs never go stale.
export const JOBS = {
  coins: { t: n => `Pick up ${n} coins`, goal: [60, 200, 400, 700], pay: [25, 50, 90, 150] },
  reach: { t: n => `Climb ${n} m in one run`, goal: [350, 700, 1100, 1450], pay: [20, 45, 90, 160], one: 1 },
  land: { t: n => `Make ${n} perfect landings`, goal: [3, 10, 20, 35], pay: [25, 50, 90, 140] },
  lead: { t: n => `Pass ${n > 1 ? n + ' chai stops' : 'a chai stop'} ahead of your rival`, goal: [1, 4, 8, 14], pay: [25, 60, 100, 160] },
  flip: { t: n => `Land ${n} flip${n > 1 ? 's' : ''}`, goal: [1, 4, 10, 20], pay: [30, 65, 110, 170] },
  whole: { t: n => `Reach ${n > 1 ? n + ' chai stops' : 'a chai stop'} in one run without losing a part`, goal: [1, 2, 3, 4], pay: [20, 45, 80, 130], one: 1 },
  wheelie: { t: n => `Do ${n} wheelies`, goal: [2, 6, 14, 25], pay: [25, 50, 90, 140] },
  nitro: { t: n => `Pick up ${n} nitro bottles`, goal: [3, 9, 18, 30], pay: [20, 45, 80, 120] },
  speed: { t: n => `Reach ${n} km/h`, goal: [75, 90, 105, 120], pay: [20, 45, 90, 150], one: 1 },
  air: { t: n => `Stay in the air for ${n} seconds`, goal: [1, 1.4, 1.8, 2.4], pay: [20, 50, 90, 140], one: 1 },
};
const ORDER = Object.keys(JOBS);
export const jobGoal = j => JOBS[j.k].goal[Math.min(3, j.l)];
export const jobText = j => JOBS[j.k].t(jobGoal(j));
export const bestCoin = save => Math.max(...STAGES.filter(s => save.stages[s.id]?.open).map(s => s.coin));
export const jobPay = (j, save) => r10(1.7 * JOBS[j.k].pay[Math.min(3, j.l)] * (1 + Math.max(0, j.l - 3) * 0.25) * bestCoin(save));
/** Keep three different jobs on the board. */
export function fillJobs(save) { save.jobs = (save.jobs || []).filter(j => JOBS[j.k]); save.jobsDone ||= {}; while (save.jobs.length < 3) { const i = save.jobNext = (save.jobNext ?? -1) + 1, k = ORDER[i % ORDER.length]; if (!save.jobs.some(j => j.k === k)) save.jobs.push({ k, l: save.jobsDone[k] || 0, n: 0 }); } return save.jobs; }
/** Something happened on the road. Returns a job if this finished it. */
export function work(save, k, v) { const j = save.jobs?.find(j => j.k === k); if (!j || j.ok) return null; const g = jobGoal(j); j.n = JOBS[k].one ? Math.max(j.n, Math.min(g, v)) : Math.min(g, j.n + v); if (j.n < g) return null; j.ok = 1; return j; }
/** Pay for finished jobs and put new ones up. Jobs for a single run start again. */
export function settle(save) { let sum = 0; const rows = []; for (const j of save.jobs) { if (j.ok) { const p = jobPay(j, save); sum += p; rows.push([`Job: ${jobText(j)}`, p, 1]); save.jobsDone[j.k] = j.l + 1; } else if (JOBS[j.k].one) j.n = 0; } save.jobs = save.jobs.filter(j => !j.ok); fillJobs(save); return { rows: rows.length > 1 ? [[`${rows.length} jobs done`, sum, 1]] : rows, sum }; }

// ---- What money buys ------------------------------------------------------------------
/** Paint schemes are the luxury: they change nothing but the look, and soak up money once the vehicle is strong. */
export const LIVERY = { plain: ['Plain', 0], duo: ['Two-tone', 1500], stripe: ['Twin stripe', 4000], rally: ['Rally', 9000], flame: ['Flames', 16000], art: ['Truck art', 25000] };
/** The next thing worth saving for: the cheapest upgrade, used for the goal line on the results screen. */
const CURE = { fuel: ['fuel', 'You ran dry'], crash: ['armour', 'You got wrecked'], flip: ['susp', 'You rolled over'], stuck: ['grip', 'You lost the climb'] };
/** What to buy next: the cure for how the last run ended if it is within reach, otherwise the cheapest upgrade. */
export function nextGoal(save) { let b = null; const of = k => { const l = save.up[k] || 0; return l >= UPGRADES[k].max ? null : { k, cost: upCost(k, l), name: `${UPGRADES[k].name} level ${l + 1}`, why: UPGRADES[k].info }; }; for (const k in UPGRADES) { const q = of(k); if (q && (!b || q.cost < b.cost)) b = q; } const [k, why] = CURE[save.why] || [], c = k && of(k); return c && c.cost <= Math.max(save.coins, b.cost * 2.5) ? { ...c, why } : b; }
export const worth = () => Object.values(PARTS).reduce((a, p) => a + p.price, 0);
