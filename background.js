// ─── Badge animation ────────────────────────────────────────────────────────

const badgeState = {
  intervalId: null,
  phase: 0
};

const badgeColors = ["#58a6ff", "#ff4d4f"];

function startBadgeAnimation() {
  if (badgeState.intervalId) {
    return;
  }
  chrome.action.setBadgeText({ text: "SCAN" });
  badgeState.intervalId = setInterval(() => {
    badgeState.phase = (badgeState.phase + 1) % 2;
    chrome.action.setBadgeBackgroundColor({ color: badgeColors[badgeState.phase] });
  }, 350);
}

function stopBadgeAnimation() {
  if (badgeState.intervalId) {
    clearInterval(badgeState.intervalId);
    badgeState.intervalId = null;
  }
  chrome.action.setBadgeText({ text: "" });
}

// ─── Privacy policy helpers ──────────────────────────────────────────────────

/**
 * Common URL path segments that indicate a privacy policy page.
 */
const PRIVACY_PATH_HINTS = [
  "privacy-policy", "privacy_policy", "privacypolicy",
  "privacy", "dataprivacy", "data-privacy",
  "legal/privacy", "legal-privacy",
  "terms-privacy", "gdpr"
];

/**
 * Common link-text patterns (lowercase) that point to a privacy policy.
 */
const PRIVACY_TEXT_HINTS = [
  "privacy policy", "privacy notice", "data privacy",
  "privacy statement", "cookie policy", "gdpr"
];

/**
 * Attempt to discover the privacy policy URL for a given page by fetching the
 * page HTML and scanning anchor tags.
 *
 * @param {string} pageUrl  The URL of the page being visited.
 * @returns {Promise<string|null>}
 */
async function discoverPrivacyPolicyUrl(pageUrl) {
  const origin = new URL(pageUrl).origin;

  // 1. Try well-known paths first (fast, no parse needed).
  const wellKnown = [
    `${origin}/privacy-policy`,
    `${origin}/privacy`,
    `${origin}/legal/privacy`
  ];

  for (const candidate of wellKnown) {
    try {
      const res = await fetch(candidate, { method: "HEAD", signal: AbortSignal.timeout(4000) });
      if (res.ok) {
        return candidate;
      }
    } catch (_) {
      // ignore
    }
  }

  // 2. Fetch the page and scan anchor tags.
  try {
    const res = await fetch(pageUrl, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) {
      return null;
    }
    const html = await res.text();

    // Use a regex scan instead of DOMParser (not available in service workers).
    const anchorRe = /<a\s[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let match;
    while ((match = anchorRe.exec(html)) !== null) {
      const href = match[1].trim();
      const text = match[2].replace(/<[^>]+>/g, "").trim().toLowerCase();

      const hrefLower = href.toLowerCase();
      const hintInHref = PRIVACY_PATH_HINTS.some((h) => hrefLower.includes(h));
      const hintInText = PRIVACY_TEXT_HINTS.some((h) => text.includes(h));

      if (hintInHref || hintInText) {
        // Resolve relative URLs.
        try {
          return new URL(href, pageUrl).href;
        } catch (_) {
          // ignore malformed href
        }
      }
    }
  } catch (_) {
    // ignore fetch errors
  }

  return null;
}

/**
 * Fetch the privacy policy page and extract its plain text.
 *
 * @param {string} policyUrl
 * @returns {Promise<string>}
 */
async function fetchPolicyText(policyUrl) {
  const res = await fetch(policyUrl, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching policy`);
  }
  const html = await res.text();

  // Strip scripts, styles, and tags; collapse whitespace.
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Summarize a privacy policy text using local AI model as fallback.
 * First tries heuristic patterns, then falls back to local AI if no patterns match.
 *
 * @param {string} text  Plain-text content of the privacy policy.
 * @returns {Promise<string[]>}   Array of summary bullet strings.
 */
async async function summarizePolicy(text) {
  const lower = text.toLowerCase();
  const bullets = [];

  // ── Data collection ──────────────────────────────────────────────────────
  const collectsPersonal =
    /collect[s]?\s+(personal|user|your)\s+(data|information)/i.test(text) ||
    /personal\s+(data|information)\s+(we\s+)?collect/i.test(text);
  if (collectsPersonal) {
    bullets.push("Collects personal data (name, email, address, etc.)");
  }

  const collectsUsage =
    /usage\s+data|browsing\s+(behavior|history|data)|interaction\s+data/i.test(text);
  if (collectsUsage) {
    bullets.push("Tracks usage and browsing behavior");
  }

  const collectsLocation = /location\s+data|geolocation|gps/i.test(text);
  if (collectsLocation) {
    bullets.push("May collect location / geolocation data");
  }

  const collectsDevice = /device\s+(id|identifier|information|data)|ip\s+address|hardware\s+id/i.test(text);
  if (collectsDevice) {
    bullets.push("Collects device identifiers and IP addresses");
  }

  // ── Cookies & tracking ───────────────────────────────────────────────────
  const usesCookies = /\bcookies?\b/i.test(text);
  if (usesCookies) {
    bullets.push("Uses cookies to track sessions and preferences");
  }

  const usesTracking =
    /tracking\s+(pixel|beacon|tag)|web\s+beacon|pixel\s+tag|analytics\s+(cookie|script)/i.test(text);
  if (usesTracking) {
    bullets.push("Uses tracking pixels or analytics beacons");
  }

  // ── Third-party sharing ──────────────────────────────────────────────────
  const sharesThirdParty =
    /shar(e|es|ing)\s+(your\s+)?(data|information)\s+(with\s+)?(third.part|partner|vendor|advertis)/i.test(text) ||
    /third.part(y|ies)\s+(partner|vendor|service|provider)/i.test(text);
  if (sharesThirdParty) {
    bullets.push("Shares data with third-party partners or advertisers");
  }

  const sellsData = /sell[s]?\s+(your\s+)?(personal\s+)?(data|information)/i.test(text);
  if (sellsData) {
    bullets.push("⚠️ May sell your personal data to third parties");
  }

  // ── Advertising ──────────────────────────────────────────────────────────
  const usesAds =
    /targeted\s+advert|behavioral\s+advert|interest.based\s+ad|personali[sz]ed\s+ad/i.test(text);
  if (usesAds) {
    bullets.push("Uses data for targeted / personalized advertising");
  }

  // ── Retention ────────────────────────────────────────────────────────────
  const hasRetention = /retain[s]?\s+(your\s+)?(data|information)|data\s+retention|retention\s+period/i.test(text);
  if (hasRetention) {
    bullets.push("Has a defined data retention policy");
  }

  // ── User rights ──────────────────────────────────────────────────────────
  const hasRightToDelete =
    /right\s+to\s+(delete|erasure|be\s+forgotten)|delete\s+your\s+(account|data)/i.test(text);
  if (hasRightToDelete) {
    bullets.push("You can request deletion of your data");
  }

  const hasRightToAccess =
    /right\s+to\s+access|access\s+your\s+(personal\s+)?(data|information)|data\s+portability/i.test(text);
  if (hasRightToAccess) {
    bullets.push("You can request access to your stored data");
  }

  const hasOptOut =
    /opt.out|unsubscribe|withdraw\s+consent|manage\s+(your\s+)?preferences/i.test(text);
  if (hasOptOut) {
    bullets.push("Provides opt-out or consent withdrawal options");
  }

  // ── Security ─────────────────────────────────────────────────────────────
  const mentionsSecurity =
    /encrypt(ion|ed|s)?|ssl|tls|secure\s+(socket|transfer|storage)|security\s+measure/i.test(text);
  if (mentionsSecurity) {
    bullets.push("Claims to use encryption or security measures");
  }

  // ── Children ─────────────────────────────────────────────────────────────
  const mentionsChildren =
    /child(ren)?|minor[s]?|coppa|under\s+(13|16|18)/i.test(text);
  if (mentionsChildren) {
    bullets.push("Has provisions regarding children's data (COPPA / age restrictions)");
  }

  // ── Compliance ───────────────────────────────────────────────────────────
  const mentionsGdpr = /\bgdpr\b|general\s+data\s+protection\s+regulation/i.test(text);
  if (mentionsGdpr) {
    bullets.push("References GDPR compliance");
  }

  const mentionsCcpa = /\bccpa\b|california\s+consumer\s+privacy/i.test(text);
  if (mentionsCcpa) {
    bullets.push("References CCPA (California) compliance");
  }

  // ── Policy changes ───────────────────────────────────────────────────────
  const notifiesChanges =
    /notify\s+(you\s+of\s+)?(changes|updates)|policy\s+(may\s+)?change|update\s+this\s+policy/i.test(text);
  if (notifiesChanges) {
    bullets.push("Policy may be updated; users may be notified of changes");
  }

  // ── Contact ──────────────────────────────────────────────────────────────
  const hasContact =
    /contact\s+us|data\s+protection\s+officer|\bdpo\b|privacy@|support@/i.test(text);
  if (hasContact) {
    bullets.push("Provides a contact or Data Protection Officer (DPO) for privacy queries");
  }

  // ── AI Fallback ──────────────────────────────────────────────────────────
  // If heuristics found fewer than 3 meaningful points, try AI summarization
  if (bullets.length < 3) {
    try {
      // Check if AI is enabled (get from storage)
      const settings = await chrome.storage.local.get({ aiSummaryEnabled: true });
      if (settings.aiSummaryEnabled) {
        const aiBullets = await summarizeWithLocalAI(text);
        if (aiBullets && aiBullets.length > 0) {
          bullets.push("🤖 AI-generated summary:");
          bullets.push(...aiBullets);
          return bullets;
        }
      }
    } catch (error) {
      console.warn("AI fallback failed:", error);
    }
  }

  if (bullets.length === 0) {
    bullets.push("No specific privacy practices could be automatically detected.");
    bullets.push("Review the full policy for details.");
  }

  return bullets;
}

/**
 * Use local AI model to summarize privacy policy text.
 * Uses Transformers.js with a lightweight summarization model.
 */
async function summarizeWithLocalAI(text) {
  // Lazy load Transformers.js
  if (!self.transformers) {
    try {
      // Import Transformers.js from CDN
      const { pipeline } = await import('https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2');
      self.transformers = { pipeline };
    } catch (error) {
      throw new Error("Failed to load Transformers.js: " + error.message);
    }
  }

  // Initialize summarization pipeline (downloads model on first use)
  if (!self.summarizer) {
    try {
      // Use DistilBART for lightweight summarization
      self.summarizer = await self.transformers.pipeline(
        'summarization',
        'Xenova/distilbart-cnn-6-6',
        { 
          revision: 'main',
          quantized: true // Use quantized version for smaller size
        }
      );
    } catch (error) {
      throw new Error("Failed to initialize AI model: " + error.message);
    }
  }

  // Truncate text to model's max length (typically 1024 tokens)
  const maxLength = 3000; // Conservative character limit
  const truncatedText = text.length > maxLength ? text.slice(0, maxLength) + "..." : text;

  try {
    // Generate summary
    const result = await self.summarizer(truncatedText, {
      max_length: 150,
      min_length: 50,
      do_sample: false
    });

    const summary = result[0]?.summary_text || "";
    if (!summary) {
      throw new Error("AI model returned empty summary");
    }

    // Convert summary to bullet points
    const sentences = summary
      .split(/[.!?]+/)
      .map(s => s.trim())
      .filter(s => s.length > 10)
      .slice(0, 5); // Max 5 points

    return sentences.map(sentence => {
      // Clean up and format as bullet points
      let cleaned = sentence.replace(/^(the\s+)?(company|website|service|policy)\s+/i, "");
      cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
      if (!cleaned.endsWith('.')) cleaned += '.';
      return cleaned;
    });

  } catch (error) {
    throw new Error("AI summarization failed: " + error.message);
  }
}

// ─── Message router ──────────────────────────────────────────────────────────

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Badge animation control
  if (message?.type === "SCAN_STATUS") {
    if (message.active) {
      startBadgeAnimation();
    } else {
      stopBadgeAnimation();
    }
    sendResponse({ ok: true });
    return false;
  }

  // Privacy policy fetch + summarize
  if (message?.type === "FETCH_PRIVACY_POLICY") {
    const pageUrl = message.url;

    (async () => {
      try {
        const policyUrl = await discoverPrivacyPolicyUrl(pageUrl);
        if (!policyUrl) {
          sendResponse({ ok: false, error: "No privacy policy link found on this page." });
          return;
        }

        const text = await fetchPolicyText(policyUrl);
        if (!text || text.length < 100) {
          sendResponse({ ok: false, error: "Privacy policy page appears to be empty." });
          return;
        }

        const bullets = await summarizePolicy(text);
        sendResponse({ ok: true, policyUrl, bullets });
      } catch (error) {
        sendResponse({ ok: false, error: error.message || "Failed to fetch privacy policy." });
      }
    })();

    // Return true to keep the message channel open for the async response.
    return true;
  }

  return false;
});
