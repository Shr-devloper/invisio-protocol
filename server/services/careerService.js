import { round1 } from '../utils/scoring.js';

/**
 * @param {object[]} mapped - mapped skills from extraction
 * @param {object} country - country view
 * @param {object[]} topOpportunities
 * @param {{ industries: object[] } | null} industryBlock
 */
export function buildCareerGuidance(mapped, country, topOpportunities, industryBlock) {
  const inform = country.informal_employment_rate ?? 0;
  const neet = country.youth_neet_rate ?? 0;
  const keySectors = country.key_sectors || [];
  const top = topOpportunities?.[0];
  const topInd = industryBlock?.industries?.[0];

  const whereToApply = [];
  if (inform > 0.45) {
    whereToApply.push(
      'Prioritize employer-verifiable outcomes (projects, hours, community references) for informal and hybrid hiring channels.'
    );
    whereToApply.push(
      'Use sector clusters active in ' +
        country.name +
        ': ' +
        keySectors.slice(0, 4).join(', ') +
        '.'
    );
  } else {
    whereToApply.push('Target registered employers and public-sector tenders where ' + country.name + ' certifies skills.');
  }
  if (top) {
    whereToApply.push('Strong fit role from your signals: "' + top.role + '" in ' + top.sector + '.');
  }

  const industriesHiring = (industryBlock?.industries || []).slice(0, 3).map((i) => i.name + ' (signal ' + i.hiringProbability + '%)');

  const realisticPathways = [];
  if (neet > 0.25) {
    realisticPathways.push('Short, stackable credentialling: micro-cert + portfolio piece within 6–9 months (aligned with youth NEET pressure in ' + country.name + ').');
  }
  realisticPathways.push('Map one bridge skill from your story to a formal job description in ' + (topInd?.name ?? 'your top industry signal') + '.');
  if (inform > 0.4) {
    realisticPathways.push('Gig and platform routes as on-ramps while formalizing: document earnings and time-boxed learning.');
  } else {
    realisticPathways.push('Apprentice / internal mobility routes: seek structured transfer inside larger employers.');
  }

  const next_steps = [
    whereToApply[0] ?? 'Tie your evidence to a named sector in ' + country.name + '.',
    industriesHiring[0] ? 'Explore hiring in: ' + industriesHiring.join('; ') : 'Build demand in your top industry cluster from the panel.',
    realisticPathways[0],
    'Refresh this profile after a country switch or a new 90-day project.',
    'Validate compensation locally: ranges are data-driven and jurisdictional pay norms vary.',
    'Use training pathways: short courses, union / guild programs, and vendor certs tied to ' + (keySectors[0] ?? 'your sector') + '.'
  ];

  return {
    where_to_apply: whereToApply,
    industries_hiring: industriesHiring,
    realistic_pathways: realisticPathways,
    next_steps: next_steps,
    next_steps_detailed: next_steps.map((s, i) => ({ step: i + 1, text: s, priority: i < 2 ? 'high' : 'medium' }))
  };
}

/**
 * @param {object} job
 * @param {object} country
 */
export function labelWorkChannelMix(job, country) {
  const inf = country.informal_employment_rate ?? 0;
  const w = job.workArrangements || { formal: 0.5, gig: 0.2, self_employed: 0.2, training: 0.1 };
  return {
    formal: round1((w.formal ?? 0) * (0.7 + 0.3 * (1 - inf)), 2),
    gig: round1((w.gig ?? 0) * (0.4 + 0.6 * inf), 2),
    self_employed: round1((w.self_employed ?? 0) * (0.3 + 0.7 * inf), 2),
    training: round1(w.training ?? 0, 2)
  };
}
