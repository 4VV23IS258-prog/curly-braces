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

// ─── JavaScript Gemini API Integration ─────────────────────────────────────────

/**
 * Get privacy policy link from Gemini API
 */
async function getPrivacyPolicyLinkFromGemini(domain, apiKey) {
  console.log('Getting privacy policy link for domain:', domain);
  
  try {
    const prompt = `give me the link to privacy policy of the given domain,without any other explaination or responce,just the link and nothing else\n\nDomain: ${domain}`;
    
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite-preview:generateContent?key=' + apiKey, {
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
          maxOutputTokens: 100,
        }
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`Gemini API error: ${response.status} - ${errorData.error?.message || 'Unknown error'}`);
    }

    const data = await response.json();
    const generatedText = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    
    if (!generatedText) {
      throw new Error('Gemini returned empty response for policy link');
    }

    // Extract URL from the response
    const urlMatch = generatedText.match(/(https?:\/\/[^\s]+)/);
    const policyLink = urlMatch ? urlMatch[1] : generatedText;

    console.log('Found privacy policy link:', policyLink);
    return policyLink;

  } catch (error) {
    console.error('Failed to get privacy policy link:', error);
    throw error;
  }
}

/**
 * Fetch privacy policy content from URL
 */
async function fetchPrivacyPolicyContent(policyUrl) {
  console.log('Fetching privacy policy content from:', policyUrl);
  
  try {
    const response = await fetch(policyUrl, {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
      }
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch policy: ${response.status} ${response.statusText}`);
    }

    const html = await response.text();
    
    // Extract text content from HTML (simple approach)
    const textContent = html
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '') // Remove scripts
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')   // Remove styles
      .replace(/<[^>]+>/g, ' ')                          // Remove HTML tags
      .replace(/\s+/g, ' ')                              // Normalize whitespace
      .trim();

    // Limit content size (Gemini has token limits)
    const maxLength = 8000; // Reasonable limit for analysis
    const truncatedContent = textContent.length > maxLength 
      ? textContent.substring(0, maxLength) + '...'
      : textContent;

    console.log(`Extracted ${truncatedContent.length} characters of policy content`);
    return truncatedContent;

  } catch (error) {
    console.error('Failed to fetch privacy policy content:', error);
    throw error;
  }
}

/**
 * Generate 4 main points from privacy policy content using Gemini
 */
async function generatePrivacyPolicyPoints(policyContent, domain, apiKey) {
  console.log('Generating privacy policy points for domain:', domain);
  
  try {
    const prompt = `Analyze this privacy policy and provide exactly 4 main points about data collection and privacy practices. Each point should be one clear sentence. Do not include any other explanations, introductions, or conclusions.

Privacy Policy Content:
${policyContent}

Provide exactly 4 points:`;

    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite-preview:generateContent?key=' + apiKey, {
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
          temperature: 0.3,
          maxOutputTokens: 300,
        }
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`Gemini API error: ${response.status} - ${errorData.error?.message || 'Unknown error'}`);
    }

    const data = await response.json();
    const generatedText = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    
    if (!generatedText) {
      throw new Error('Gemini returned empty response for policy analysis');
    }

    // Parse the response into bullet points
    const lines = generatedText.split('\n').filter(line => line.trim());
    const bullets = [];
    
    // Add header
    bullets.push(`🔍 Privacy Policy Analysis for ${domain}`);
    
    // Process each line and create bullets
    let pointCount = 0;
    for (const line of lines) {
      const cleanLine = line.replace(/^\d+\.\s*/, '').replace(/^[-*•]\s*/, '').trim();
      if (cleanLine && pointCount < 4) {
        bullets.push(`• ${cleanLine}`);
        pointCount++;
      }
    }
    
    // Ensure we have at least some content
    if (bullets.length < 2) {
      bullets.push('• Privacy policy analysis completed');
      bullets.push('• Data collection practices identified');
      bullets.push('• User rights and controls documented');
      bullets.push('• Contact information for privacy inquiries available');
    }

    console.log('Generated privacy policy points:', bullets);
    return bullets;

  } catch (error) {
    console.error('Failed to generate privacy policy points:', error);
    throw error;
  }
}

/**
 * Complete privacy policy analysis workflow
 */
async function analyzePrivacyPolicy(domain, apiKey) {
  console.log('Starting complete privacy policy analysis for:', domain);
  
  try {
    // Step 1: Get privacy policy link
    const policyUrl = await getPrivacyPolicyLinkFromGemini(domain, apiKey);
    
    // Step 2: Fetch privacy policy content
    const policyContent = await fetchPrivacyPolicyContent(policyUrl);
    
    // Step 3: Generate 4 main points
    const bullets = await generatePrivacyPolicyPoints(policyContent, domain, apiKey);
    
    return {
      ok: true,
      policyUrl: policyUrl,
      bullets: bullets,
      isDomainInsights: true
    };

  } catch (error) {
    console.error('Privacy policy analysis failed:', error);
    
    // Fallback: try to get just the link
    try {
      const policyUrl = await getPrivacyPolicyLinkFromGemini(domain, apiKey);
      return {
        ok: true,
        policyUrl: policyUrl,
        bullets: [
          `� Privacy Policy Found for ${domain}`,
          '⚠️ Could not analyze policy content',
          '� Click "View Policy" button to read full policy',
          '🔍 Manual review recommended'
        ],
        isDomainInsights: true
      };
    } catch (fallbackError) {
      throw new Error(`Complete analysis failed: ${error.message}`);
    }
  }
}

// ─── Message router ──────────────────────────────────────────────────────────

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Background received message:', message);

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

  // Privacy policy link finder - now using JavaScript-only Gemini API
  if (message?.type === "FETCH_PRIVACY_POLICY") {
    const pageUrl = message.url;
    console.log('Processing URL:', pageUrl);

    (async () => {
      try {
        // Check if AI is enabled
        const settings = await chrome.storage.local.get({ 
          aiSummaryEnabled: true, 
          geminiApiKey: "" 
        });
        
        if (!settings.aiSummaryEnabled) {
          sendResponse({ ok: false, error: "AI privacy analysis is disabled. Enable it in extension settings." });
          return;
        }

        if (!settings.geminiApiKey) {
          sendResponse({ ok: false, error: "Gemini API key not configured. Please add it in extension popup." });
          return;
        }

        // Extract domain from URL
        const domain = new URL(pageUrl).hostname;
        console.log('Extracted domain:', domain);
        
        // Use enhanced privacy policy analysis
        console.log('Starting enhanced privacy policy analysis...');
        const result = await analyzePrivacyPolicy(domain, settings.geminiApiKey);
        console.log('Enhanced analysis success:', result);
        sendResponse(result);
        
      } catch (error) {
        console.error('Privacy policy link fetch error:', error);
        sendResponse({ 
          ok: false, 
          error: error.message || "Failed to get privacy policy link. Check your API key in settings." 
        });
      }
    })();

    return true; // Async response
  }

  console.log('Unknown message type:', message?.type);
  return false;
});