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

// ─── Simple Domain Display ───────────────────────────────────────────────────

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

  // Simple domain extraction - no LLM calls
  if (message?.type === "FETCH_PRIVACY_POLICY") {
    const pageUrl = message.url;
    console.log('Processing URL:', pageUrl);

    try {
      // Extract domain from URL
      const domain = new URL(pageUrl).hostname;
      console.log('Extracted domain:', domain);
      
      // Return simple domain info
      sendResponse({ 
        ok: true, 
        policyUrl: "", 
        bullets: [
          `📍 Current domain: ${domain}`,
          `🔗 Full URL: ${pageUrl}`,
          `✅ Extension communication working`,
          `🧪 Debug mode active`,
          `🚀 Ready for next steps`
        ],
        isDomainInsights: true
      });
      
    } catch (error) {
      console.error('Domain extraction error:', error);
      sendResponse({ 
        ok: false, 
        error: `Failed to extract domain: ${error.message}` 
      });
    }

    return false; // Synchronous response
  }

  console.log('Unknown message type:', message?.type);
  return false;
});