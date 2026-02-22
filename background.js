/**
 * Background Service Worker — "The Brain"
 * Always-on monitoring via chrome.webRequest.
 * Captures targetSquareUid and username when isMonitoring is ON.
 */

// ─── Initialization ───
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get('isMonitoring', (result) => {
    if (result.isMonitoring === undefined) {
      chrome.storage.local.set({ isMonitoring: false });
    }
  });
  // Clear badge on install
  chrome.action.setBadgeText({ text: '' });
  console.log('[BPM] Extension installed. Monitoring is OFF by default.');
});

chrome.runtime.onStartup.addListener(() => {
  // Restore badge state on browser startup
  chrome.storage.local.get('isMonitoring', (result) => {
    if (result.isMonitoring) {
      chrome.action.setBadgeText({ text: 'ON' });
      chrome.action.setBadgeBackgroundColor({ color: '#F0B90B' });
    }
  });
});

// ─── Helper: Extract username from a Binance profile URL ───
const extractUsernameFromUrl = (url) => {
  try {
    const urlObj = new URL(url);
    // Matches: /en/square/profile/Username, /vi/square/profile/Username, /square/profile/Username
    const match = urlObj.pathname.match(/\/square\/profile\/([^/?#]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
};

// ─── Core: Intercept network requests ───
chrome.webRequest.onBeforeRequest.addListener(
  (details) => {
    const { url, tabId } = details;

    // Strict filter: only care about the profile API call
    if (!url.includes('queryUserProfilePageContentsWithFilter')) {
      return;
    }

    // Check if monitoring is enabled
    chrome.storage.local.get('isMonitoring', (result) => {
      if (!result.isMonitoring) {
        return; // Monitoring is OFF, ignore
      }

      try {
        // Extract targetSquareUid from URL params
        const urlObj = new URL(url);
        const targetSquareUid = urlObj.searchParams.get('targetSquareUid');

        if (!targetSquareUid) {
          console.warn('[BPM] Request matched but no targetSquareUid found.');
          return;
        }

        // Get the tab's URL to extract username
        if (tabId && tabId > 0) {
          chrome.tabs.get(tabId, (tab) => {
            if (chrome.runtime.lastError) {
              console.warn('[BPM] Could not get tab info:', chrome.runtime.lastError.message);
              // Still save the userid even without username
              saveCapture(targetSquareUid, null);
              return;
            }

            const username = extractUsernameFromUrl(tab.url);
            saveCapture(targetSquareUid, username);
          });
        } else {
          // No valid tabId, just save userid
          saveCapture(targetSquareUid, null);
        }
      } catch (err) {
        console.error('[BPM] Error processing request:', err);
      }
    });
  },
  {
    urls: ['*://*.binance.com/*'],
  }
);

// ─── Save captured data and update badge ───
const saveCapture = (userid, username) => {
  const data = {
    captured_userid: userid,
    captured_at: new Date().toISOString(),
  };

  if (username) {
    data.captured_username = username;
  }

  chrome.storage.local.set(data, () => {
    console.log(`[BPM] ✅ Captured — userid: ${userid}, username: ${username || '(unknown)'}`);

    // Update badge to notify user
    chrome.action.setBadgeText({ text: 'OK' });
    chrome.action.setBadgeBackgroundColor({ color: '#0ECB81' }); // Green
  });
};

// ─── Message handler for popup ───
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'GET_STATE') {
    chrome.storage.local.get(
      ['isMonitoring', 'captured_userid', 'captured_username', 'captured_at'],
      (result) => {
        sendResponse(result);
      }
    );
    return true; // async
  }

  if (message.type === 'SET_MONITORING') {
    const isOn = !!message.value;
    chrome.storage.local.set({ isMonitoring: isOn }, () => {
      if (isOn) {
        chrome.action.setBadgeText({ text: 'ON' });
        chrome.action.setBadgeBackgroundColor({ color: '#F0B90B' }); // Gold
      } else {
        // Clear badge and captured data
        chrome.action.setBadgeText({ text: '' });
        chrome.storage.local.remove(['captured_userid', 'captured_username', 'captured_at']);
      }
      console.log(`[BPM] Monitoring ${isOn ? 'ON' : 'OFF'}`);
      sendResponse({ success: true, isMonitoring: isOn });
    });
    return true; // async
  }
});

// ─── Auto-reset: Detect profile change via tab URL updates ───
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  // Only react to completed URL changes on Binance
  if (changeInfo.status !== 'complete' || !tab.url) return;
  if (!tab.url.includes('binance.com')) return;

  chrome.storage.local.get(
    ['isMonitoring', 'captured_username'],
    (result) => {
      if (!result.isMonitoring) return; // Monitoring OFF, ignore

      const newUsername = extractUsernameFromUrl(tab.url);
      const oldUsername = result.captured_username;

      // Case 1: Was on a profile, now navigated to a DIFFERENT profile
      // Case 2: Was on a profile, now left the profile page entirely
      if (oldUsername && newUsername !== oldUsername) {
        // Clear old captured data, reset badge to "ON" (ready for next)
        chrome.storage.local.remove(
          ['captured_userid', 'captured_username', 'captured_at'],
          () => {
            chrome.action.setBadgeText({ text: 'ON' });
            chrome.action.setBadgeBackgroundColor({ color: '#F0B90B' });
            console.log(
              `[BPM] 🔄 Profile changed: "${oldUsername}" → "${newUsername || '(left profile)'}". Reset to listening.`
            );
          }
        );
      }
    }
  );
});

console.log('[BPM] Service worker initialized.');
