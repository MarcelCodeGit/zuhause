// „Lernen“: montags eine Erinnerung mit dem Thema der Woche (nur für Personen, die das eingeschaltet haben)
import { ROADMAP, READY, TRACKS } from '../../docs/js/modules/lernen/curriculum.js';
import { weekNumber, currentLesson, mondayOf } from '../../docs/js/modules/lernen/srs.js';

const berlinDate = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

export function buildLearnPush(settings, doneIds, today) {
  const start = settings?.learn?.start;
  if (!start || !settings?.push?.learn) return null;
  const week = weekNumber(start, today);
  const { lesson, behind } = currentLesson(ROADMAP, READY, new Set(doneIds), week);
  if (!lesson) return null;
  const t = TRACKS[lesson.track];
  return {
    title: `🎓 Lernen: ${lesson.title}`,
    body: behind ? `${t.emoji} ${lesson.teaser} – plus ${behind} zum Nachholen. ca. 30 Min.` : `${t.emoji} ${lesson.teaser} · ca. 30 Min.`,
    url: `./#/lernen?lektion=${lesson.id}`,
    tag: `learn-${lesson.id}`,
  };
}

export async function runLearn({ db, send, now, log, cfg, rows, notifyUser }) {
  const today = berlinDate(now());
  const monday = mondayOf(today);
  const settings = rows(await db.from('user_settings').select('user_id, settings'));
  let sent = 0;
  for (const s of settings) {
    if (!s.settings?.push?.learn || !s.settings?.learn?.start) continue;
    const key = `learn:${s.user_id}:${monday}`;
    if (rows(await db.from('provider_cache').select('key').eq('key', key)).length) continue;
    const done = rows(await db.from('learn_progress').select('lesson, status').eq('user_id', s.user_id)).filter((r) => r.status === 'done').map((r) => r.lesson);
    const payload = buildLearnPush(s.settings, done, today);
    if (!payload) continue;
    log(`🎓 ${payload.title}`);
    sent += await notifyUser(db, send, s.user_id, payload, log, cfg);
    if (!cfg.dryRun) rows(await db.from('provider_cache').upsert({ key, value: { sent: true }, updated_at: now().toISOString() }, { onConflict: 'key' }));
  }
  return sent;
}
