/**
 * Core HTTP surface for analysis: bilingual summarize, country catalog,
 * full analyze pipeline (LLM extract → map → risk/opportunity/industry/career),
 * and reframe (reuse extraction for a new country). Persists profiles on /analyze when Mongo is up.
 */
import { Router } from 'express';
import mongoose from 'mongoose';
import { Profile } from '../models/Profile.js';
import { getCountryView, getCountryCatalog } from '../services/configContext.js';
import { extractStructuredSkills, suggestFutureProofFocus } from '../services/aiService.js';
import { getTaxonomyNames, mapSkillsToTaxonomy, getAllSkillEntries } from '../services/skillService.js';
import { buildRiskProfile } from '../services/riskService.js';
import { buildGrowthPath, matchOpportunities } from '../services/opportunityService.js';
import { scoreIndustriesForProfile } from '../services/industryService.js';
import { buildCareerGuidance } from '../services/careerService.js';
import { buildOpportunityIntelligence } from '../services/opportunityIntelligenceService.js';
import { buildBilingualSummary } from '../services/summaryService.js';

export const analyzeRouter = Router();

analyzeRouter.post('/summarize', async (req, res, next) => {
  try {
    const { result, displayLanguage, country: countryIdOverride } = req.body ?? {};
    if (!result || typeof result !== 'object') {
      return res.status(400).json({ error: 'Request body must include a result object' });
    }
    const {
      summary_en,
      summary_local,
      language,
      voice_locale,
      translation_applied,
      translate_error: translateError
    } = await buildBilingualSummary(result, { displayLanguage: displayLanguage ?? 'auto', countryId: countryIdOverride });
    return res.json({
      summary: summary_local,
      summary_en,
      summary_local,
      language,
      voice_locale,
      translation_applied,
      translate_error: translateError === true
    });
  } catch (e) {
    next(e);
  }
});

analyzeRouter.get('/config/countries', async (_req, res, next) => {
  try {
    const { countries, referenceGdpPppUsd } = await getCountryCatalog();
    res.json({
      referenceGdpPppUsd,
      countries: countries.map((c) => ({
        id: c.id,
        name: c.name,
        region: c.region,
        income_group: c.income_group,
        informal_employment_rate: c.informal_employment_rate,
        youth_neet_rate: c.youth_neet_rate,
        gdp_per_capita: c.gdp_per_capita,
        key_sectors: c.key_sectors,
        currency: c.currency,
        currencySymbol: c.currencySymbol,
        i18n: c.i18n,
        realDataInsights: c.realDataInsights ?? null,
        prosperityIndex: c.prosperityIndex ?? null
      }))
    });
  } catch (e) {
    next(e);
  }
});

/**
 * @param {object} params
 * @param {boolean} [params.skipFutureProofAi]
 */
async function assembleResult({
  userStory,
  country,
  mapped,
  unmapped,
  aiSkills,
  skipFutureProofAi = false
}) {
  const userSkillIds = mapped.map((m) => m.taxonomy.id);
  const skillCategories = [...new Set(mapped.map((m) => m.taxonomy.category))];

  const riskFull = await buildRiskProfile(mapped, country);
  const { futureProofFromDataset, ...risk } = riskFull;

  const { opportunities } = await matchOpportunities(userSkillIds, country);
  const growthPath = buildGrowthPath(opportunities);

  const industryBlock = await scoreIndustriesForProfile(skillCategories, country);
  const opportunityIntelligence = await buildOpportunityIntelligence({
    mapped,
    unmapped,
    country,
    userSkillIds,
    skillCategories,
    industryBlock,
    topOpportunities: opportunities
  });
  const career = buildCareerGuidance(mapped, country, opportunities, industryBlock);

  const skillNamesForAi = mapped.map((m) => m.taxonomy.name);
  const seedNames = (await getAllSkillEntries()).map((e) => e.name);
  let futureProofAi = [];
  if (!skipFutureProofAi) {
    try {
      futureProofAi = await suggestFutureProofFocus(userStory, skillNamesForAi, seedNames);
    } catch {
      futureProofAi = [];
    }
  }

  return {
    meta: {
      protocol: 'INVISIO',
      version: 3,
      country,
      generatedAt: new Date().toISOString()
    },
    extraction: { ai: aiSkills, mapped, unmapped },
    risk,
    futureProof: {
      dataset: futureProofFromDataset,
      aiFocus: futureProofAi
    },
    opportunities: { top: opportunities, growthPath },
    /** @deprecated Use opportunityIntelligence.industries (richer). Kept for older clients. */
    industries: industryBlock,
    opportunityIntelligence,
    careerGuidance: career
  };
}

analyzeRouter.post('/analyze', async (req, res, next) => {
  try {
    const { userStory, country: countryId } = req.body ?? {};
    if (!userStory || typeof userStory !== 'string' || !userStory.trim()) {
      return res.status(400).json({ error: 'userStory is required' });
    }
    if (!countryId || typeof countryId !== 'string') {
      return res.status(400).json({ error: 'country is required' });
    }

    const country = await getCountryView(countryId);
    if (!country) {
      return res.status(400).json({ error: `Unknown country: ${countryId}` });
    }

    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not available. Set MONGO_URI in server/.env' });
    }

    const taxonomyNames = await getTaxonomyNames();
    const aiSkills = await extractStructuredSkills(userStory, taxonomyNames);
    const { mapped, unmapped } = await mapSkillsToTaxonomy(aiSkills);

    const result = await assembleResult({
      userStory,
      country,
      mapped,
      unmapped,
      aiSkills
    });

    const doc = await Profile.create({
      input: userStory,
      skills: mapped,
      result,
      country: countryId
    });

    return res.json({ profileId: doc._id.toString(), result });
  } catch (err) {
    if (err.message?.includes('GROQ_API_KEY')) {
      return res.status(503).json({ error: 'AI service not configured' });
    }
    next(err);
  }
});

/**
 * Recompute opportunities, risk, industries, and career for an existing extraction (same user story) with a new country.
 */
analyzeRouter.post('/reframe', async (req, res, next) => {
  try {
    const { country: countryId, extraction, userStory: story } = req.body ?? {};
    if (!countryId || !extraction?.mapped) {
      return res.status(400).json({ error: 'country and extraction.mapped are required' });
    }

    const country = await getCountryView(countryId);
    if (!country) {
      return res.status(400).json({ error: `Unknown country: ${countryId}` });
    }

    const userStory = typeof story === 'string' && story.trim() ? story.trim() : '';
    const mapped = extraction.mapped;
    const unmapped = extraction.unmapped ?? [];
    const aiSkills = extraction.ai ?? { skills: [] };

    const result = await assembleResult({
      userStory: userStory || 'Recalculated for ' + country.name,
      country,
      mapped,
      unmapped,
      aiSkills,
      skipFutureProofAi: true
    });

    if (mongoose.connection.readyState === 1 && req.body.profileId) {
      try {
        await Profile.findByIdAndUpdate(req.body.profileId, {
          $set: { result, country: countryId, skills: mapped }
        });
      } catch {
        /* optional update */
      }
    }

    return res.json({ result, country: countryId });
  } catch (err) {
    if (err.message?.includes('GROQ_API_KEY')) {
      return res.status(503).json({ error: 'AI service not configured' });
    }
    next(err);
  }
});
