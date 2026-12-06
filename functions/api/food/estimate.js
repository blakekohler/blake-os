import Anthropic from '@anthropic-ai/sdk';

// Max AI estimates per day. The app has no login, so this caps what a leaked URL could spend.
const DAILY_LIMIT = 40;

const SYSTEM = `You estimate nutrition for a single meal so it can be logged in a food tracker.
The user is an adult man cutting weight (about 1800 kcal and 160 g protein a day), so be accurate rather than generous.
Use typical US portion sizes unless the description or photo shows otherwise. If a brand is named, use that product's label values.
Break the meal into its main items. Round calories to the nearest 5 and macros to whole grams.
Set confidence to "low" when the portion size is a guess, and say what you assumed in notes (one short sentence).`;

const SCHEMA = {
  type: 'object',
  properties: {
    name: { type: 'string', description: 'Short meal name for the log, e.g. "3 eggs, toast, protein shake"' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          portion: { type: 'string' },
          calories: { type: 'integer' },
          protein: { type: 'integer' },
          carbs: { type: 'integer' },
          fat: { type: 'integer' }
        },
        required: ['name', 'portion', 'calories', 'protein', 'carbs', 'fat'],
        additionalProperties: false
      }
    },
    confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
    notes: { type: 'string' }
  },
  required: ['name', 'items', 'confidence', 'notes'],
  additionalProperties: false
};

// POST /api/food/estimate — { text?, image?: { media_type, data(base64) }, date } → estimated meal
export async function onRequestPost(context) {
  const user = context.data.user;
  const db = context.env.DB;
  if (!context.env.ANTHROPIC_API_KEY) {
    return Response.json({ error: 'AI estimates are not set up (ANTHROPIC_API_KEY secret missing).' }, { status: 503 });
  }

  const { text, image, date } = await context.request.json();
  if (!text && !image) return Response.json({ error: 'Describe the meal or add a photo.' }, { status: 400 });
  const day = date || new Date().toISOString().slice(0, 10);

  const usage = await db.prepare(`SELECT calls FROM ai_usage WHERE user = ? AND date = ?`).bind(user, day).first();
  if (usage && usage.calls >= DAILY_LIMIT) {
    return Response.json({ error: `Daily AI limit reached (${DAILY_LIMIT}). Enter this one manually.` }, { status: 429 });
  }
  await db.prepare(
    `INSERT INTO ai_usage (user, date, calls) VALUES (?, ?, 1)
     ON CONFLICT(user, date) DO UPDATE SET calls = calls + 1`
  ).bind(user, day).run();

  const content = [];
  if (image && image.data) {
    content.push({ type: 'image', source: { type: 'base64', media_type: image.media_type || 'image/jpeg', data: image.data } });
  }
  content.push({ type: 'text', text: text ? `Meal: ${text}` : 'Estimate the meal in this photo.' });

  const client = new Anthropic({ apiKey: context.env.ANTHROPIC_API_KEY });
  let response;
  try {
    response = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      system: SYSTEM,
      messages: [{ role: 'user', content }]
    });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) {
      return Response.json({ error: 'AI is busy, try again in a minute.' }, { status: 429 });
    } else if (err instanceof Anthropic.AuthenticationError) {
      return Response.json({ error: 'The Anthropic API key is invalid.' }, { status: 502 });
    } else if (err instanceof Anthropic.APIError) {
      return Response.json({ error: `AI request failed (${err.status}): ${err.error?.error?.message || err.message}` }, { status: 502 });
    }
    throw err;
  }

  if (response.stop_reason === 'refusal') {
    return Response.json({ error: 'The AI could not estimate this meal. Enter it manually.' }, { status: 422 });
  }
  const textBlock = response.content.find(b => b.type === 'text');
  let meal;
  try {
    meal = JSON.parse(textBlock ? textBlock.text : '');
  } catch {
    return Response.json({ error: 'Could not read the AI estimate. Try again.' }, { status: 502 });
  }

  const totals = { calories: 0, protein: 0, carbs: 0, fat: 0 };
  for (const item of meal.items) {
    for (const k of Object.keys(totals)) totals[k] += item[k] || 0;
  }
  return Response.json({ ...meal, ...totals });
}
