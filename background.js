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

// ─── AI-Only Privacy Analysis ────────────────────────────────────────────────

/**
 * Use Gemini API to provide privacy insights about a domain/company.
 * This is now the main and only analysis method.
 */
async function getPrivacyInsightsForDomain(domain) {
  // Get API key from storage
  const { geminiApiKey } = await chrome.storage.local.get({ geminiApiKey: "" });
  if (!geminiApiKey) {
    throw new Error("Gemini API key not configured. Please add it in the extension popup.");
  }

  const prompt = `Analyze the privacy practices of "${domain}" and provide exactly 5 key privacy insights. Focus on:

1. What types of personal data they typically collect
2. How they use and share user data
3. Notable privacy practices or concerns
4. User control and rights available
5. Any known privacy incidents or reputation

Format as exactly 5 concise bullet points. Use ⚠️ for concerning practices. Base this on your knowledge of this company/service.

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

  // Privacy policy AI analysis - simplified to AI-only
  if (message?.type === "FETCH_PRIVACY_POLICY") {
    const pageUrl = message.url;

    (async () => {
      try {
        console.log('Starting AI privacy analysis for:', pageUrl);
        
        // Check if AI is enabled
        const settings = await chrome.storage.local.get({ aiSummaryEnabled: true });
        if (!settings.aiSummaryEnabled) {
          sendResponse({ ok: false, error: "AI privacy analysis is disabled. Enable it in extension settings." });
          return;
        }

        // Extract domain and get AI insights
        const domain = new URL(pageUrl).hostname;
        console.log('Analyzing domain:', domain);
        
        const bullets = await getPrivacyInsightsForDomain(domain);
        console.log('AI analysis complete, bullets:', bullets.length);
        
        sendResponse({ 
          ok: true, 
          policyUrl: "", 
          bullets: ["🤖 AI Privacy Analysis:", ...bullets],
          isDomainInsights: true
        });
        
      } catch (error) {
        console.error('AI privacy analysis error:', error);
        sendResponse({ 
          ok: false, 
          error: error.message || "AI privacy analysis failed. Check your API key in settings." 
        });
      }
    })();

    // Return true to keep the message channel open for the async response.
    return true;
  }

  return false;
});