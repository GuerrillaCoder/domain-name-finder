import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export type GenerationType =
  | 'wordplay'
  | 'latin'
  | 'association'
  | 'compound'
  | 'creative'
  | 'abbreviation';

export interface DomainSuggestion {
  baseName: string;
  generationType: GenerationType;
  reasoning: string;
  score: number;
}

interface GenerationPrompt {
  description: string;
  batchSize: number;
  excludeNames?: string[];
}

const GENERATION_STYLES = [
  {
    style: 'creative',
    prompt: 'Generate CREATIVE and INVENTIVE domain names using wordplay, puns, and imaginative combinations. Think outside the box.'
  },
  {
    style: 'derivative',
    prompt: 'Generate DERIVATIVE domain names based on industry terms, variations of common words, and semantic associations.'
  },
  {
    style: 'abstract',
    prompt: 'Generate ABSTRACT domain names that are completely made-up words, focusing on sound, rhythm, and memorability rather than meaning.'
  },
  {
    style: 'compound',
    prompt: 'Generate COMPOUND domain names by combining two relevant concepts or words in clever ways.'
  },
  {
    style: 'metaphorical',
    prompt: 'Generate METAPHORICAL domain names using analogies, symbols, and figurative language related to the business.'
  },
  {
    style: 'technical',
    prompt: 'Generate TECHNICAL-sounding domain names using prefixes like neo-, tech-, cyber-, quantum-, etc.'
  },
  {
    style: 'minimalist',
    prompt: 'Generate MINIMALIST domain names that are short, simple, and easy to remember. Prefer 4-8 character names.'
  },
  {
    style: 'playful',
    prompt: 'Generate PLAYFUL and FUN domain names that are catchy, energetic, and memorable.'
  }
];

const GENERATION_SYSTEM_PROMPT = `You are a creative domain name generator. Generate unique, memorable, and brandable domain names based on the business description provided.

Rules:
1. Domain names must be 3-15 characters long
2. Use only lowercase letters and numbers (no hyphens at start/end)
3. Create pronounceable and memorable names
4. Avoid trademark issues with major brands
5. Score each suggestion 0-100 based on relevance, memorability, and brandability
6. IMPORTANT: Generate EXACTLY the requested number of suggestions

Return a JSON object with a "suggestions" array containing all requested domain names.`;

let generationRound = 0; // Track which round we're on for style rotation

export async function generateDomainSuggestions(
  description: string,
  batchSize: number = 50,
  excludeNames: string[] = [],
  attemptNumber: number = 0
): Promise<DomainSuggestion[]> {
  try {
    // Rotate through different styles based on attempt number
    const styleIndex = attemptNumber % GENERATION_STYLES.length;
    const currentStyle = GENERATION_STYLES[styleIndex];

    // Build exclusion context with history
    let excludeClause = '';
    if (excludeNames.length > 0) {
      const recentExclusions = excludeNames.slice(-30); // Show last 30 to avoid token limits
      excludeClause = `\n\nPreviously generated (DO NOT repeat these): ${recentExclusions.join(', ')}\nTotal already generated: ${excludeNames.length} names`;
    }

    // Add variety prompt after a few rounds
    const varietyPrompt = attemptNumber > 2
      ? `\n\n${currentStyle.prompt}\nBe extra creative and divergent from previous suggestions.`
      : '';

    const userPrompt = `Business Description: ${description}

Generate EXACTLY ${batchSize} unique domain name suggestions.${excludeClause}${varietyPrompt}

Style focus for this batch: ${currentStyle.style.toUpperCase()}

Return as JSON with this exact structure:
{
  "suggestions": [
    {
      "baseName": "example",
      "generationType": "${currentStyle.style}",
      "reasoning": "Brief explanation (max 20 words)",
      "score": 85
    }
  ]
}

IMPORTANT: Return exactly ${batchSize} unique suggestions.`;

    // Increase temperature for more variety on later attempts
    const temperature = Math.min(0.7 + (attemptNumber * 0.1), 1.2);

    const completion = await openai.chat.completions.create({
      model: 'gpt-4-turbo-preview',
      messages: [
        { role: 'system', content: GENERATION_SYSTEM_PROMPT },
        { role: 'user', content: userPrompt }
      ],
      response_format: { type: 'json_object' },
      temperature: temperature,
      max_tokens: 3000, // Increased to handle 50 suggestions
    });

    const response = completion.choices[0]?.message?.content;
    if (!response) {
      throw new Error('No response from OpenAI');
    }

    const parsed = JSON.parse(response);
    const suggestions = parsed.suggestions || parsed;

    // Validate and sanitize suggestions
    const validSuggestions = (Array.isArray(suggestions) ? suggestions : [])
      .filter(s => s.baseName && s.score)
      .map(s => ({
        baseName: sanitizeDomainName(s.baseName),
        generationType: s.generationType || 'creative',
        reasoning: s.reasoning || 'Creative domain name suggestion',
        score: Math.min(100, Math.max(0, parseInt(s.score) || 70)),
      }))
      .filter(s => s.baseName.length >= 3 && s.baseName.length <= 15)
      .filter(s => !excludeNames.includes(s.baseName)); // Extra check to avoid duplicates

    // If we didn't get enough, log it
    if (validSuggestions.length < batchSize) {
      console.warn(`Only got ${validSuggestions.length} valid suggestions out of ${batchSize} requested`);
    }

    return validSuggestions;

  } catch (error) {
    console.error('Domain generation error:', error);

    // Fallback generation if OpenAI fails
    if (error instanceof Error && error.message.includes('rate_limit')) {
      return generateFallbackSuggestions(description, batchSize);
    }

    throw new Error(`Failed to generate domain suggestions: ${error}`);
  }
}

function sanitizeDomainName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/^-+|-+$/g, '')
    .slice(0, 15);
}

function validateGenerationType(type: string): GenerationType {
  const validTypes: GenerationType[] = [
    'wordplay', 'latin', 'association',
    'compound', 'creative', 'abbreviation'
  ];

  return validTypes.includes(type as GenerationType)
    ? type as GenerationType
    : 'creative';
}

// Fallback domain generation without AI
function generateFallbackSuggestions(
  description: string,
  batchSize: number
): DomainSuggestion[] {
  const words = description
    .toLowerCase()
    .split(/\s+/)
    .filter(w => w.length > 3)
    .slice(0, 5);

  const prefixes = ['smart', 'quick', 'easy', 'pro', 'neo', 'tech', 'web'];
  const suffixes = ['hub', 'zone', 'spot', 'base', 'core', 'lab', 'io'];

  const suggestions: DomainSuggestion[] = [];

  // Generate compound combinations
  for (let i = 0; i < batchSize && i < words.length; i++) {
    const word = words[i];
    const prefix = prefixes[i % prefixes.length];
    const suffix = suffixes[i % suffixes.length];

    suggestions.push({
      baseName: sanitizeDomainName(prefix + word),
      generationType: 'compound',
      reasoning: `Combines ${prefix} with key concept`,
      score: 70 + Math.floor(Math.random() * 20),
    });

    if (suggestions.length < batchSize) {
      suggestions.push({
        baseName: sanitizeDomainName(word + suffix),
        generationType: 'compound',
        reasoning: `Key concept with ${suffix} suffix`,
        score: 70 + Math.floor(Math.random() * 20),
      });
    }
  }

  return suggestions.slice(0, batchSize);
}

// Streaming version for SSE with improved generation
export async function* generateDomainSuggestionsStream(
  description: string,
  totalTarget: number = 10,
  batchSize: number = 50  // Changed default to 50 for efficiency
): AsyncGenerator<DomainSuggestion> {
  const allSuggestions: string[] = [];
  let attemptsCount = 0;
  const maxAttempts = Math.ceil((totalTarget * 3) / batchSize); // Adjust for larger batches

  while (allSuggestions.length < totalTarget && attemptsCount < maxAttempts) {
    try {
      const newSuggestions = await generateDomainSuggestions(
        description,
        batchSize,
        allSuggestions,
        attemptsCount  // Pass attempt number for style rotation
      );

      attemptsCount++;

      for (const suggestion of newSuggestions) {
        if (!allSuggestions.includes(suggestion.baseName)) {
          allSuggestions.push(suggestion.baseName);
          yield suggestion;

          if (allSuggestions.length >= totalTarget) {
            return;
          }
        }
      }

      // Add delay to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 1000));

    } catch (error) {
      console.error(`Generation attempt ${attemptsCount} failed:`, error);

      // Continue trying with exponential backoff
      const backoffDelay = Math.min(1000 * Math.pow(2, attemptsCount), 30000);
      await new Promise(resolve => setTimeout(resolve, backoffDelay));
    }
  }
}

// Batch generation for testing
export async function generateBulkDomainSuggestions(
  descriptions: string[],
  batchSizePerDescription: number = 5
): Promise<Map<string, DomainSuggestion[]>> {
  const results = new Map<string, DomainSuggestion[]>();

  for (const description of descriptions) {
    try {
      const suggestions = await generateDomainSuggestions(
        description,
        batchSizePerDescription
      );
      results.set(description, suggestions);
    } catch (error) {
      console.error(`Failed to generate for "${description}":`, error);
      results.set(description, []);
    }
  }

  return results;
}