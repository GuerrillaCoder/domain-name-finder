// Domain name validation utilities

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export interface DomainValidationRules {
  minLength?: number;
  maxLength?: number;
  allowHyphens?: boolean;
  allowNumbers?: boolean;
  checkReserved?: boolean;
  checkProfanity?: boolean;
}

const DEFAULT_RULES: DomainValidationRules = {
  minLength: 1,
  maxLength: 63,
  allowHyphens: true,
  allowNumbers: true,
  checkReserved: true,
  checkProfanity: true,
};

// Reserved domain names (common protocols and services)
const RESERVED_NAMES = [
  'www',
  'ftp',
  'mail',
  'smtp',
  'pop',
  'imap',
  'admin',
  'administrator',
  'root',
  'test',
  'demo',
  'example',
  'localhost',
  'api',
  'app',
  'blog',
  'shop',
  'store',
  'support',
  'help',
  'docs',
  'documentation',
];

// Common profanity list (simplified for production)
const PROFANITY_LIST: string[] = [
  // Add appropriate filtering terms
];

// Validate a single domain name
export function validateDomainName(
  name: string,
  rules: DomainValidationRules = {}
): ValidationResult {
  const r = { ...DEFAULT_RULES, ...rules };
  const errors: string[] = [];

  // Convert to lowercase for validation
  const domainName = name.toLowerCase();

  // Length validation
  if (domainName.length < r.minLength!) {
    errors.push(`Domain name must be at least ${r.minLength} characters`);
  }

  if (domainName.length > r.maxLength!) {
    errors.push(`Domain name cannot exceed ${r.maxLength} characters`);
  }

  // Character validation
  const validCharRegex = r.allowHyphens
    ? r.allowNumbers
      ? /^[a-z0-9-]+$/
      : /^[a-z-]+$/
    : r.allowNumbers
    ? /^[a-z0-9]+$/
    : /^[a-z]+$/;

  if (!validCharRegex.test(domainName)) {
    const allowed = [
      'lowercase letters',
      r.allowNumbers && 'numbers',
      r.allowHyphens && 'hyphens',
    ]
      .filter(Boolean)
      .join(', ');
    errors.push(`Domain name can only contain ${allowed}`);
  }

  // Hyphen position validation
  if (r.allowHyphens) {
    if (domainName.startsWith('-')) {
      errors.push('Domain name cannot start with a hyphen');
    }
    if (domainName.endsWith('-')) {
      errors.push('Domain name cannot end with a hyphen');
    }
    if (domainName.includes('--')) {
      errors.push('Domain name cannot contain consecutive hyphens');
    }
  }

  // Reserved name check
  if (r.checkReserved && RESERVED_NAMES.includes(domainName)) {
    errors.push(`"${domainName}" is a reserved domain name`);
  }

  // Profanity check
  if (r.checkProfanity && containsProfanity(domainName)) {
    errors.push('Domain name contains inappropriate content');
  }

  // Check if it starts with 'xn--' (punycode)
  if (domainName.startsWith('xn--')) {
    errors.push('Internationalized domain names are not supported');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// Validate TLD format
export function validateTld(tld: string): ValidationResult {
  const errors: string[] = [];

  // Remove leading dot if present
  const cleanTld = tld.startsWith('.') ? tld.substring(1) : tld;

  // TLD rules
  if (cleanTld.length < 2) {
    errors.push('TLD must be at least 2 characters');
  }

  if (cleanTld.length > 63) {
    errors.push('TLD cannot exceed 63 characters');
  }

  if (!/^[a-z]+$/.test(cleanTld)) {
    errors.push('TLD can only contain lowercase letters');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// Validate full domain (name.tld)
export function validateFullDomain(fullDomain: string): ValidationResult {
  const errors: string[] = [];

  const parts = fullDomain.toLowerCase().split('.');

  if (parts.length < 2) {
    errors.push('Domain must include both name and TLD (e.g., example.com)');
    return { valid: false, errors };
  }

  if (parts.length > 2) {
    errors.push('Subdomains are not supported');
    return { valid: false, errors };
  }

  const [name, tld] = parts;

  // Validate name part
  const nameValidation = validateDomainName(name);
  if (!nameValidation.valid) {
    errors.push(...nameValidation.errors);
  }

  // Validate TLD part
  const tldValidation = validateTld(tld);
  if (!tldValidation.valid) {
    errors.push(...tldValidation.errors);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// Check for trademark conflicts (basic check)
export function checkTrademarkConflict(domainName: string): string[] {
  const conflicts: string[] = [];

  const commonTrademarks = [
    'google',
    'facebook',
    'amazon',
    'apple',
    'microsoft',
    'netflix',
    'tesla',
    'coca-cola',
    'disney',
    'nike',
    'adidas',
    'samsung',
    'sony',
    'toyota',
    'bmw',
    'mercedes',
    'louis-vuitton',
    'gucci',
    'rolex',
    'walmart',
  ];

  const cleanName = domainName.toLowerCase().replace(/-/g, '');

  for (const trademark of commonTrademarks) {
    const cleanTrademark = trademark.replace(/-/g, '');
    if (
      cleanName === cleanTrademark ||
      cleanName.startsWith(cleanTrademark) ||
      cleanName.endsWith(cleanTrademark)
    ) {
      conflicts.push(trademark);
    }
  }

  return conflicts;
}

// Check for profanity
function containsProfanity(text: string): boolean {
  const lowerText = text.toLowerCase();

  for (const word of PROFANITY_LIST) {
    if (lowerText.includes(word)) {
      return true;
    }
  }

  return false;
}

// Generate domain variations
export function generateDomainVariations(baseName: string): string[] {
  const variations: string[] = [];

  // Original
  variations.push(baseName);

  // With common prefixes
  const prefixes = ['get', 'my', 'the', 'go', 'use', 'try'];
  for (const prefix of prefixes) {
    if (!baseName.startsWith(prefix)) {
      variations.push(prefix + baseName);
    }
  }

  // With common suffixes
  const suffixes = ['app', 'hub', 'io', 'hq', 'pro', 'net', 'web'];
  for (const suffix of suffixes) {
    if (!baseName.endsWith(suffix)) {
      variations.push(baseName + suffix);
    }
  }

  // Remove vowels (if result is still pronounceable)
  const noVowels = baseName.replace(/[aeiou]/g, '');
  if (noVowels.length >= 3 && noVowels !== baseName) {
    variations.push(noVowels);
  }

  // Double letters
  if (baseName.length <= 10) {
    const lastChar = baseName[baseName.length - 1];
    if (!/[0-9]/.test(lastChar)) {
      variations.push(baseName + lastChar);
    }
  }

  // Add number suffixes
  variations.push(baseName + '24');
  variations.push(baseName + '365');
  variations.push(baseName + '247');

  // Filter valid variations
  return variations
    .filter(v => v.length >= 3 && v.length <= 15)
    .filter(v => validateDomainName(v).valid)
    .slice(0, 10);
}

// Score domain quality
export function scoreDomainQuality(domainName: string): number {
  let score = 100;

  // Length penalty
  if (domainName.length > 10) {
    score -= (domainName.length - 10) * 2;
  }
  if (domainName.length > 15) {
    score -= (domainName.length - 15) * 3;
  }

  // Hyphen penalty
  const hyphenCount = (domainName.match(/-/g) || []).length;
  score -= hyphenCount * 10;

  // Number penalty
  const hasNumbers = /[0-9]/.test(domainName);
  if (hasNumbers) {
    score -= 5;
  }

  // Vowel balance bonus
  const vowelCount = (domainName.match(/[aeiou]/g) || []).length;
  const consonantCount = (domainName.match(/[bcdfghjklmnpqrstvwxyz]/g) || []).length;
  const vowelRatio = vowelCount / (vowelCount + consonantCount);

  if (vowelRatio >= 0.3 && vowelRatio <= 0.5) {
    score += 5; // Good vowel balance
  }

  // Memorability bonus for short names
  if (domainName.length <= 6) {
    score += 10;
  }

  // Dictionary word bonus (simplified check)
  const commonWords = ['tech', 'web', 'net', 'app', 'shop', 'store', 'blog'];
  if (commonWords.some(word => domainName.includes(word))) {
    score += 5;
  }

  // Trademark conflict penalty
  const conflicts = checkTrademarkConflict(domainName);
  score -= conflicts.length * 20;

  return Math.max(0, Math.min(100, score));
}

// Suggest improvements for a domain name
export function suggestDomainImprovements(domainName: string): string[] {
  const suggestions: string[] = [];

  // Length suggestions
  if (domainName.length > 15) {
    suggestions.push('Consider shortening the domain name to 15 characters or less');
  }

  if (domainName.length < 4) {
    suggestions.push('Very short domain names may be hard to find available');
  }

  // Hyphen suggestions
  if (domainName.includes('-')) {
    const withoutHyphens = domainName.replace(/-/g, '');
    if (withoutHyphens.length <= 15) {
      suggestions.push(`Try "${withoutHyphens}" without hyphens`);
    }
  }

  // Number suggestions
  if (/[0-9]/.test(domainName)) {
    const withoutNumbers = domainName.replace(/[0-9]/g, '');
    if (withoutNumbers.length >= 3) {
      suggestions.push(`Consider "${withoutNumbers}" without numbers`);
    }
  }

  // Trademark suggestions
  const conflicts = checkTrademarkConflict(domainName);
  if (conflicts.length > 0) {
    suggestions.push(
      `Warning: Possible trademark conflict with: ${conflicts.join(', ')}`
    );
  }

  // Vowel balance
  const vowelCount = (domainName.match(/[aeiou]/g) || []).length;
  if (vowelCount === 0) {
    suggestions.push('Consider adding vowels for better pronunciation');
  }

  return suggestions;
}

// Batch validation
export function validateDomainBatch(
  domains: string[],
  rules: DomainValidationRules = {}
): Map<string, ValidationResult> {
  const results = new Map<string, ValidationResult>();

  for (const domain of domains) {
    results.set(domain, validateDomainName(domain, rules));
  }

  return results;
}