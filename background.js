// ─── Native messaging for fast Python backend ────────────────────────────────

/**
 * Use Python native messaging host for fast privacy analysis
 */
async function analyzePrivacyWithPython(pageUrl) {
  try {
    // Get API key from storage
    const { geminiApiKey } = await chrome.storage.local.get({ geminiApiKey: "" });
    
    return new Promise((resolve, reject) => {
      const port = chrome.runtime.connectNative('com.privacyguard.analyzer');
      
      port.onMessage.addListener((response) => {
        port.disconnect();
        if (response.success) {
          resolve({
            ok: true,
            policyUrl: response.policy_url,
            bullets: response.bullets,
            isDomainInsights: response.source === 'domain_insights'
          });
        } else {
          reject(new Error(response.error || 'Python backend failed'));
        }
      });
      
      port.onDisconnect.addListener(() => {
        if (chrome.runtime.lastError) {
          reject(new Error(`Native messaging failed: ${chrome.runtime.lastError.message}`));
        } else {
          reject(new Error('Native messaging disconnected unexpectedly'));
        }
      });
      
      // Send analysis request
      port.postMessage({
        action: 'analyze_privacy',
        url: pageUrl,
        api_key: geminiApiKey || null
      });
    });
  } catch (error) {
    throw new Error(`Native messaging error: ${error.message}`);
  }
}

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

  // 1. Try well-known paths first (fast, no parse needed) - run in parallel
  const wellKnown = [
    `${origin}/privacy-policy`,
    `${origin}/privacy`,
    `${origin}/legal/privacy`
  ];

  // Check all well-known paths simultaneously with shorter timeout
  const wellKnownPromises = wellKnown.map(async (candidate) => {
    try {
      const res = await fetch(candidate, { method: "HEAD", signal: AbortSignal.timeout(2000) });
      return res.ok ? candidate : null;
    } catch (_) {
      return null;
    }
  });

  const wellKnownResults = await Promise.all(wellKnownPromises);
  const foundWellKnown = wellKnownResults.find(result => result !== null);
  if (foundWellKnown) {
    return foundWellKnown;
  }

  // 2. Fetch the page and scan anchor tags (with shorter timeout)
  try {
    const res = await fetch(pageUrl, { signal: AbortSignal.timeout(4000) });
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
  const res = await fetch(policyUrl, { signal: AbortSignal.timeout(6000) });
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
        const aiBullets = await summarizeWithGemini(text);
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
 * Use Gemini API to summarize privacy policy text.
 * Requires API key to be stored in chrome.storage.local
 */
async function summarizeWithGemini(text) {
  // Get API key from storage
  const { geminiApiKey } = await chrome.storage.local.get({ geminiApiKey: "" });
  if (!geminiApiKey) {
    throw new Error("Gemini API key not configured. Please add it in the extension popup.");
  }

  // Truncate text to reasonable length (Gemini can handle more but let's be conservative)
  const maxLength = 8000;
  const truncatedText = text.length > maxLength ? text.slice(0, maxLength) + "..." : text;

  const prompt = `Analyze this privacy policy and extract the key privacy practices as bullet points. Focus on:
- What personal data is collected
- How data is used and shared
- User rights and controls
- Security measures
- Third-party involvement
- Data retention
- Compliance (GDPR, CCPA, etc.)

Format as concise bullet points (max 8 points). Use ⚠️ for concerning practices.

Privacy Policy Text:
${truncatedText}`;

  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiApiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: prompt
          }]
        }],
        generationConfig: {
          temperature: 0.1,
          topK: 1,
          topP: 0.8,
          maxOutputTokens: 500,
        },
        safetySettings: [
          {
            category: "HARM_CATEGORY_HARASSMENT",
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          },
          {
            category: "HARM_CATEGORY_HATE_SPEECH", 
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          },
          {
            category: "HARM_CATEGORY_SEXUALLY_EXPLICIT",
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          },
          {
            category: "HARM_CATEGORY_DANGEROUS_CONTENT",
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          }
        ]
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`Gemini API error: ${response.status} - ${errorData.error?.message || 'Unknown error'}`);
    }

    const data = await response.json();
    const generatedText = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
    
    if (!generatedText) {
      throw new Error("Gemini returned empty response");
    }

    // Parse bullet points from the response
    const bullets = generatedText
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.startsWith('•') || line.startsWith('-') || line.startsWith('*'))
      .map(line => line.replace(/^[•\-*]\s*/, '').trim())
      .filter(line => line.length > 10)
      .slice(0, 8); // Max 8 points

    if (bullets.length === 0) {
      // Fallback: split by sentences if no bullet points found
      return generatedText
        .split(/[.!?]+/)
        .map(s => s.trim())
        .filter(s => s.length > 15)
        .slice(0, 6)
        .map(sentence => {
          let cleaned = sentence.charAt(0).toUpperCase() + sentence.slice(1);
          if (!cleaned.endsWith('.')) cleaned += '.';
          return cleaned;
        });
    }

    return bullets;

  } catch (error) {
    throw new Error(`Gemini API failed: ${error.message}`);
  }
}

/**
 * Use Gemini API to provide general privacy insights about a domain/company
 * when no privacy policy is found on the page.
 */
async function getPrivacyInsightsForDomain(domain) {
  // Get API key from storage
  const { geminiApiKey } = await chrome.storage.local.get({ geminiApiKey: "" });
  if (!geminiApiKey) {
    throw new Error("Gemini API key not configured. Please add it in the extension popup.");
  }

  const prompt = `Provide 5 key privacy insights about "${domain}" based on your knowledge of this company/service. Focus on:

1. What types of personal data they typically collect
2. How they use and share user data
3. Notable privacy practices or concerns
4. User control and rights
5. Any known privacy incidents or reputation

Format as exactly 5 concise bullet points. Use ⚠️ for concerning practices. If you don't have specific information about this domain, provide general insights about similar services in that category.

Domain: ${domain}`;

  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiApiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: prompt
          }]
        }],
        generationConfig: {
          temperature: 0.2,
          topK: 1,
          topP: 0.8,
          maxOutputTokens: 400,
        },
        safetySettings: [
          {
            category: "HARM_CATEGORY_HARASSMENT",
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          },
          {
            category: "HARM_CATEGORY_HATE_SPEECH", 
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          },
          {
            category: "HARM_CATEGORY_SEXUALLY_EXPLICIT",
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          },
          {
            category: "HARM_CATEGORY_DANGEROUS_CONTENT",
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          }
        ]
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`Gemini API error: ${response.status} - ${errorData.error?.message || 'Unknown error'}`);
    }

    const data = await response.json();
    const generatedText = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
    
    if (!generatedText) {
      throw new Error("Gemini returned empty response");
    }

    // Parse bullet points from the response
    const bullets = generatedText
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.startsWith('•') || line.startsWith('-') || line.startsWith('*') || /^\d+\./.test(line))
      .map(line => line.replace(/^[•\-*]\s*/, '').replace(/^\d+\.\s*/, '').trim())
      .filter(line => line.length > 10)
      .slice(0, 5); // Exactly 5 points

    if (bullets.length === 0) {
      // Fallback: split by sentences if no bullet points found
      return generatedText
        .split(/[.!?]+/)
        .map(s => s.trim())
        .filter(s => s.length > 15)
        .slice(0, 5)
        .map(sentence => {
          let cleaned = sentence.charAt(0).toUpperCase() + sentence.slice(1);
          if (!cleaned.endsWith('.') && !cleaned.endsWith('!') && !cleaned.endsWith('?')) cleaned += '.';
          return cleaned;
        });
    }

    return bullets;

  } catch (error) {
    throw new Error(`Gemini API failed: ${error.message}`);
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
        console.log('Starting privacy analysis for:', pageUrl);
        
        // Skip Python backend for now - go straight to JavaScript
        const settings = await chrome.storage.local.get({ aiSummaryEnabled: true });
        console.log('Settings loaded:', settings);
        
        // Start both operations simultaneously
        const policyPromise = discoverPrivacyPolicyUrl(pageUrl);
        const domainInsightsPromise = settings.aiSummaryEnabled 
          ? getPrivacyInsightsForDomain(new URL(pageUrl).hostname).catch(err => {
              console.log('Domain insights failed:', err.message);
              return { error: err.message };
            })
          : Promise.resolve({ error: "AI disabled" });

        console.log('Starting policy discovery...');
        const policyUrl = await policyPromise;
        console.log('Policy URL found:', policyUrl);
        
        if (policyUrl) {
          // Found a policy - fetch and analyze it
          try {
            console.log('Fetching policy text...');
            const text = await fetchPolicyText(policyUrl);
            console.log('Policy text length:', text?.length);
            
            if (!text || text.length < 100) {
              // Policy page is empty, fall back to domain insights
              console.log('Policy empty, trying domain insights...');
              const domainResult = await domainInsightsPromise;
              if (domainResult.error) {
                sendResponse({ ok: false, error: "Privacy policy page appears to be empty." });
                return;
              }
              sendResponse({ 
                ok: true, 
                policyUrl: "", 
                bullets: ["🤖 AI-generated insights (empty policy):", ...domainResult],
                isDomainInsights: true
              });
              return;
            }

            console.log('Analyzing policy with heuristics...');
            const bullets = await summarizePolicy(text);
            console.log('Analysis complete, bullets:', bullets.length);
            sendResponse({ ok: true, policyUrl, bullets });
            return;
          } catch (error) {
            console.log('Policy fetch failed:', error.message);
            // Policy fetch failed, fall back to domain insights
            const domainResult = await domainInsightsPromise;
            if (domainResult.error) {
              sendResponse({ ok: false, error: error.message || "Failed to fetch privacy policy." });
              return;
            }
            sendResponse({ 
              ok: true, 
              policyUrl: "", 
              bullets: ["🤖 AI-generated insights (policy fetch failed):", ...domainResult],
              isDomainInsights: true
            });
            return;
          }
        } else {
          // No policy found - use domain insights
          console.log('No policy found, trying domain insights...');
          const domainResult = await domainInsightsPromise;
          console.log('Domain insights result:', domainResult);
          
          if (domainResult.error) {
            sendResponse({ ok: false, error: "No privacy policy found and AI insights unavailable: " + domainResult.error });
            return;
          }
          sendResponse({ 
            ok: true, 
            policyUrl: "", 
            bullets: ["🤖 AI-generated insights (no policy found):", ...domainResult],
            isDomainInsights: true
          });
        }
      } catch (error) {
        console.error('Privacy analysis error:', error);
        sendResponse({ ok: false, error: error.message || "Failed to analyze privacy information." });
      }
    })();

    // Return true to keep the message channel open for the async response.
    return true;
  }

  return false;
});
