/**
 * Human-readable summary from a full /analyze `result` object.
 * No JSON, no taxonomy jargon, no fake guarantees — only plain language grounded in the payload.
 */

import { translateText } from './translationService.js';
import {
  primaryLanguageCode,
  resolveContentLanguage,
  resolveLanguageForCountry
} from './languageConfigService.js';

/**
 * @param {unknown[]} items
 * @param {number} [max]
 */
function takeItems(items, max = 4) {
  return items.filter(Boolean).slice(0, max);
}

/**
 * @param {number} score 0-100
 * @returns {{ label: string; phrase: string }}
 */
function riskInWords(score) {
  if (score >= 60) {
    return {
      label: 'higher',
      phrase:
        'many hands-on or routine parts of the work you described may keep changing with tools and software, so steady learning helps'
    };
  }
  if (score >= 45) {
    return {
      label: 'moderate',
      phrase: 'a mix of stable and fast-changing work shows up in your story — flexibility and learning small new tools is a good habit here'
    };
  }
  return {
    label: 'relatively lower',
    phrase: 'the skills you lead with are less about repetitive tasks, though every job still evolves over time'
  };
}

/**
 * @param {object} result
 * @returns {string}
 */
export function buildHumanSummary(result) {
  if (!result || typeof result !== 'object') {
    return 'We could not build a summary because the analysis data was missing. Try running your story again.';
  }

  const country = result.meta?.country?.name || 'your country';
  const keySectors = (result.meta?.country?.key_sectors || []).filter(Boolean).slice(0, 4);
  const mapped = result.extraction?.mapped || [];
  const riskPct = result.risk?.riskScorePercent ?? 0;
  const perSkill = result.risk?.perSkill || [];
  const opps = result.opportunities?.top || [];
  const oi = result.opportunityIntelligence;
  const growth = result.opportunities?.growthPath;
  const career = result.careerGuidance;

  const skillNames = takeItems(
    mapped.map((m) => m?.taxonomy?.name).filter(Boolean),
    5
  );
  const topRoles = takeItems(
    opps.map((o) => o?.role).filter(Boolean),
    3
  );
  const evidenceHook = (() => {
    const e = mapped[0]?.evidence;
    if (!e || typeof e !== 'string') return '';
    const t = e.trim();
    if (t.length < 8) return '';
    return t.length > 140 ? `${t.slice(0, 137)}...` : t;
  })();

  const leadSkills =
    skillNames.length > 0
      ? (() => {
          if (skillNames.length === 1) return skillNames[0];
          const head = skillNames.slice(0, 3);
          if (skillNames.length <= 3) return head.join(', ');
          return `${head.join(', ')} and ${skillNames.length - 3} more strengths`;
        })()
    : '';

  const sectorsText =
    keySectors.length > 0
      ? `In ${country}, the sectors that show up as especially relevant in this dataset are: ${keySectors.join(
          ', '
        )}. That backdrop colors pay bands, who is hiring, and how “stable” a lane might feel.`
      : `Labor markets in ${country} mix formal employers, small firms, and informal work in ways the numbers only partly capture — we still use your story, plus this economy’s shape, to keep the next beats honest.`;

  const opening = skillNames.length
    ? `Your story, in one breath: you are carrying ${leadSkills} into rooms where work is read quickly and quietly — LinkedIn, interviews, a cousin’s intro, a client email. The thread that makes you recognizable${
        evidenceHook
          ? ` is the detail you left us: “${evidenceHook}” —`
          : ' is the concrete work behind those words —'
      } that is the spine we build from here, not a badge someone else chose for you.`
    : `We could only hear a faint echo of your skills this time — a few more concrete moments (what you built, who you held steady, which tools you actually touched) will turn this from a sketch into a portrait. The guidance below still respects ${country}’s labor market, but you deserve sharper matches next pass.`;

  const riskW = riskInWords(riskPct);
  const riskBit = `The plot twist you cannot outsource: over the next years, we estimate about ${Math.round(
    riskPct
  )}% of the work pattern in your story sits where tools and software may keep nibbling or reshaping tasks — a ${riskW.label} reading. What that means in human language: ${riskW.phrase}.`;

  const riskyNames = (result.risk?.riskySkills || []).map((s) => s.name).filter(Boolean);
  const safeNames = (result.risk?.safeSkills || []).map((s) => s.name).filter(Boolean);
  const riskDetail = [];
  if (riskyNames.length) riskDetail.push(`Skills to upskill or pair with other strengths: ${riskyNames.join(', ')}.`);
  if (safeNames.length) riskDetail.push(`Relatively durable angles to lean on: ${safeNames.join(', ')}.`);
  if (perSkill.length && perSkill.length <= 6) {
    const bits = perSkill
      .slice(0, 4)
      .map((p) => `${p.name} (around ${p.adjustedAutomationScore}% in this pass)`);
    if (bits.length)
      riskDetail.push(
        `By skill, the picture looks like: ${bits.join('; ')}.`
      );
  }

  const oppBlock = [];
  if (topRoles.length) {
    oppBlock.push(
      `The next act — not a promise, a compass: a few role directions that line up with your mix and the signals in this market for ${country}: ${topRoles.join(
        ', '
      )}. Think of them as scenes you could try on, not contracts fate signed for you.`
    );
  }
  for (const o of opps.slice(0, 2)) {
    if (o?.salary?.display) {
      oppBlock.push(
        `For "${o.role}", typical pay context in the model is around ${o.salary.display}, with ${o.demandLabel || 'mixed'} demand.`
      );
    }
  }

  const oiBits = [];
  if (oi?.readiness_score) {
    const rs = oi.readiness_score;
    oiBits.push(
      `Your planning readiness index is about ${rs.readiness_score} out of 100 (${rs.level?.toLowerCase() || 'see details above'}). That is a way to think about how much evidence and market fit you already have — not a hire probability.`
    );
  }
  if (oi?.industries?.length) {
    const inds = oi.industries.slice(0, 3).map((i) => `${i.name} (${(i.demand_level || 'mixed').toLowerCase()} demand signal)`);
    oiBits.push(`Industry fit lines up most with: ${inds.join(', ')}.`);
  }
  if (oi?.company_types?.length) {
    const types = oi.company_types.slice(0, 3).map((c) => c.type);
    oiBits.push(`Ways to work that fit structurally (not specific firms): ${types.join(', ')}.`);
  }

  const doNext = [];
  if (oi?.application_path?.length) {
    for (const step of oi.application_path.slice(0, 4)) {
      if (step) doNext.push(String(step).trim());
    }
  } else if (career?.next_steps?.length) {
    for (const s of career.next_steps.slice(0, 4)) doNext.push(String(s).trim());
  } else if (oi?.next_steps?.length) {
    for (const s of oi.next_steps.slice(0, 4)) doNext.push(String(s).trim());
  }
  if (oi?.skill_gaps?.length) {
    for (const g of oi.skill_gaps.slice(0, 3)) {
      if (g) doNext.push(`Strengthen: ${g}`);
    }
  }

  if (growth?.timeline?.length) {
    oiBits.push(
      `A phased path you could follow starts with: "${growth.timeline[0]?.title || 'nearer-term action'}" and builds toward later steps in the plan on your dashboard.`
    );
  }

  const practical = doNext.length
    ? `What happens next (small beats, not a life plan):\n${doNext.map((l) => `• ${l}`).join('\n')}`
    : `If you need one next beat to stage tomorrow: name a single target role, choose one room to show up in (a local employer type, a platform, a person who hires people like you in ${country}), and book a follow-up you will actually keep.`;

  const whereApply = (career?.where_to_apply || []).slice(0, 2);
  const whereLine =
    whereApply.length > 0 ? `\n\nWorth also considering: ${whereApply.join(' ')}` : '';

  return [
    opening,
    '',
    sectorsText,
    '',
    ...oppBlock,
    '',
    oiBits.filter(Boolean).join(' '),
    whereLine,
    '',
    riskBit,
    ...riskDetail.map((p) => ` ${p}`.trim()).filter((p) => p.length),
    '',
    practical
  ]
    .filter((line) => line !== null && line !== undefined)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * @param {object} result
 * @returns {Promise<{ language: string; fallback_language: string; voice_locale: string }>}
 */
export async function resolveI18nForResult(result) {
  const c = result?.meta?.country;
  if (c?.i18n) return c.i18n;
  if (c?.id) {
    return resolveLanguageForCountry({ countryId: c.id, countryName: c.name });
  }
  return resolveLanguageForCountry({});
}

/**
 * English narrative first, then machine translation to the effective locale (from country config and optional override).
 * @param {object} result
 * @param {{ displayLanguage?: string; countryId?: string }} [opts]
 * @returns {Promise<{ summary_en: string; summary_local: string; language: string; voice_locale: string; translation_applied: boolean; translate_error?: boolean }>}
 */
export async function buildBilingualSummary(result, { displayLanguage = 'auto', countryId: countryIdOverride } = {}) {
  const summary_en = buildHumanSummary(result);
  let i18n = await resolveI18nForResult(result);
  if (countryIdOverride && typeof countryIdOverride === 'string') {
    i18n = await resolveLanguageForCountry({
      countryId: countryIdOverride,
      countryName: result?.meta?.country?.name
    });
  }
  const target = resolveContentLanguage(displayLanguage, i18n);
  const voice = i18n.voice_locale || 'en-US';
  if (primaryLanguageCode(target) === 'en') {
    return {
      summary_en,
      summary_local: summary_en,
      language: target,
      voice_locale: voice,
      translation_applied: false
    };
  }
  try {
    const summary_local = await translateText(summary_en, target);
    return {
      summary_en,
      summary_local: summary_local && summary_local.trim() ? summary_local : summary_en,
      language: target,
      voice_locale: voice,
      translation_applied: true
    };
  } catch {
    return {
      summary_en,
      summary_local: summary_en,
      language: 'en',
      voice_locale: primaryLanguageCode(i18n.fallback_language || 'en') === 'en' ? 'en-US' : voice,
      translation_applied: false,
      translate_error: true
    };
  }
}
