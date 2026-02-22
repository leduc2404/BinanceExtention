/**
 * Popup Script
 * Manages the ON/OFF toggle, displays captured data, generates YAML.
 */

(() => {
  'use strict';

  // ─── DOM Elements ───
  const monitorToggle = document.getElementById('monitor-toggle');
  const toggleStatusText = document.getElementById('toggle-status-text');
  const statusBar = document.getElementById('status-bar');
  const statusText = document.getElementById('status-text');
  const scenarioA = document.getElementById('scenario-a');
  const scenarioB = document.getElementById('scenario-b');
  const actionsSection = document.getElementById('actions-section');
  const usernameDisplay = document.getElementById('username-display');
  const useridDisplay = document.getElementById('userid-display');
  const weightInput = document.getElementById('weight-input');
  const generateBtn = document.getElementById('generate-btn');
  const copyBtn = document.getElementById('copy-btn');
  const yamlPreviewSection = document.getElementById('yaml-preview-section');
  const yamlOutput = document.getElementById('yaml-output');
  const toast = document.getElementById('toast');

  // ─── State ───
  let generatedYaml = null;

  // ─── Helpers ───

  const setStatus = (type, text) => {
    statusBar.className = `status-bar status-${type}`;
    statusText.textContent = text;
  };

  const showToast = (msg = 'Đã sao chép vào clipboard!') => {
    const toastMsg = document.getElementById('toast-message');
    toastMsg.textContent = msg;
    toast.classList.remove('hidden');
    toast.classList.add('show');
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.classList.add('hidden'), 300);
    }, 2000);
  };

  const generateYamlString = (username, userid, weight) => {
    return [
      `- username: ${username}`,
      `  userid: ${userid}`,
      `  weight: ${weight}`,
      `  priority: true`,
    ].join('\n');
  };

  const updateButtons = () => {
    const hasWeight = weightInput.value.trim() !== '';
    generateBtn.disabled = !hasWeight;
    copyBtn.disabled = !generatedYaml;
  };

  // ─── Show Scenario A (Data Found) ───
  const showDataFound = (username, userid) => {
    usernameDisplay.textContent = username || '(không rõ)';
    useridDisplay.textContent = userid;
    scenarioA.classList.remove('hidden');
    scenarioB.classList.add('hidden');
    actionsSection.classList.remove('hidden');
    setStatus('ready', '✅ Đã bắt được dữ liệu');
  };

  // ─── Show Scenario B (Listening) ───
  const showListening = () => {
    scenarioA.classList.add('hidden');
    scenarioB.classList.remove('hidden');
    actionsSection.classList.add('hidden');
    yamlPreviewSection.classList.add('hidden');
    setStatus('loading', '🔍 Đang lắng nghe dữ liệu...');
  };

  // ─── Show Idle (Monitoring OFF) ───
  const showIdle = () => {
    scenarioA.classList.add('hidden');
    scenarioB.classList.add('hidden');
    actionsSection.classList.add('hidden');
    yamlPreviewSection.classList.add('hidden');
    setStatus('idle', 'Chưa bật giám sát');
  };

  // ─── Toggle Handler ───
  monitorToggle.addEventListener('change', () => {
    const isOn = monitorToggle.checked;

    chrome.runtime.sendMessage(
      { type: 'SET_MONITORING', value: isOn },
      (response) => {
        if (response?.success) {
          updateToggleUI(isOn);

          if (isOn) {
            // After turning ON, check if there's already data
            showListening();
          } else {
            // Turned OFF — clear everything
            generatedYaml = null;
            showIdle();
          }
        }
      }
    );
  });

  const updateToggleUI = (isOn) => {
    toggleStatusText.textContent = isOn ? 'Đang bật' : 'Đang tắt';
    toggleStatusText.className = `toggle-status ${isOn ? 'on' : ''}`;
  };

  // ─── Initialize Popup ───
  const init = () => {
    chrome.runtime.sendMessage({ type: 'GET_STATE' }, (state) => {
      if (chrome.runtime.lastError) {
        setStatus('error', 'Lỗi kết nối background');
        return;
      }

      const { isMonitoring, captured_userid, captured_username } = state || {};

      // Update toggle
      monitorToggle.checked = !!isMonitoring;
      updateToggleUI(!!isMonitoring);

      if (!isMonitoring) {
        // Monitoring is OFF
        showIdle();
        return;
      }

      // Monitoring is ON
      if (captured_userid) {
        // Scenario A: Data found
        showDataFound(captured_username, captured_userid);
      } else {
        // Scenario B: Waiting for data
        showListening();
      }
    });
  };

  // ─── Event Listeners ───

  weightInput.addEventListener('input', updateButtons);

  generateBtn.addEventListener('click', () => {
    const weight = parseInt(weightInput.value, 10);

    if (isNaN(weight)) {
      showToast('⚠️ Vui lòng nhập trọng số hợp lệ!');
      return;
    }

    const username = usernameDisplay.textContent;
    const userid = useridDisplay.textContent;

    generatedYaml = generateYamlString(username, userid, weight);
    yamlOutput.textContent = generatedYaml;
    yamlPreviewSection.classList.remove('hidden');
    updateButtons();
  });

  copyBtn.addEventListener('click', async () => {
    if (!generatedYaml) return;

    try {
      await navigator.clipboard.writeText(generatedYaml);
      showToast('✅ Đã sao chép vào clipboard!');
    } catch {
      // Fallback
      const textarea = document.createElement('textarea');
      textarea.value = generatedYaml;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      showToast('✅ Đã sao chép vào clipboard!');
    }
  });

  // ─── Start ───
  init();
})();
