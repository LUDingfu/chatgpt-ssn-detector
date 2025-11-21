// simple SSN detect：123-45-6789
const SSN_REGEX = /\b\d{3}-\d{2}-\d{4}\b/;

let modalElement = null;
let allowSendOnce = false; // mark: user has confirmed to send

/**
 * get ChatGPT input area（contenteditable div）
 */
function getInputElement() {
    // use id first
    const byId = document.getElementById("prompt-textarea");
    if (byId) return byId;

    // fallback: find a contenteditable ProseMirror area
    const fallback = document.querySelector(
        'div[contenteditable="true"][data-virtualkeyboard="true"]'
    );
    return fallback || null;
}

/**
 * get current input text
 */
function getInputText() {
    const el = getInputElement();
    if (!el) return "";
    // use innerText / textContent in ProseMirror
    return el.innerText || el.textContent || "";
}

/**
 * check if the current text contains SSN
 */
function containsSSN(text) {
    return SSN_REGEX.test(text);
}

/**
 * log the time of "blocked"（only log the timestamp）
 */
function logBlockedAttempt() {
    const timestamp = Date.now();
    chrome.runtime.sendMessage({
        type: "LOG_SSN_BLOCK",
        timestamp
    });
}

/**
 * create / show warning modal
 */
function showSSNWarningModal() {
    if (!modalElement) {
        modalElement = document.createElement("div");
        modalElement.id = "ssn-warning-modal";

        Object.assign(modalElement.style, {
            position: "fixed",
            inset: "0",
            backgroundColor: "rgba(0,0,0,0.4)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: "999999"
        });

        modalElement.innerHTML = `
      <div style="
        background: #1f2937;
        color: #f9fafb;
        padding: 16px 20px;
        border-radius: 8px;
        max-width: 400px;
        width: 90%;
        box-shadow: 0 10px 25px rgba(0,0,0,0.4);
        font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      ">
        <h2 style="margin-top: 0; font-size: 18px; margin-bottom: 8px;">
          ⚠️ SSN detected
        </h2>
        <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 1.4;">
          This message appears to contain a Social Security Number (SSN).
          Are you sure you want to send it to ChatGPT?
        </p>
        <div style="display: flex; justify-content: flex-end; gap: 8px;">
          <button id="ssn-cancel-btn" style="
            padding: 6px 12px;
            border-radius: 4px;
            border: 1px solid #4b5563;
            background: #111827;
            color: #e5e7eb;
            cursor: pointer;
            font-size: 13px;
          ">
            Cancel
          </button>
          <button id="ssn-send-anyway-btn" style="
            padding: 6px 12px;
            border-radius: 4px;
            border: none;
            background: #1d4ed8;
            color: white;
            cursor: pointer;
            font-size: 13px;
          ">
            Send anyway
          </button>
        </div>
      </div>
    `;

        document.body.appendChild(modalElement);

        const cancelBtn = modalElement.querySelector("#ssn-cancel-btn");
        const sendBtn = modalElement.querySelector("#ssn-send-anyway-btn");

        cancelBtn.addEventListener("click", () => {
            hideSSNWarningModal();
        });

        sendBtn.addEventListener("click", () => {
            hideSSNWarningModal();
            allowSendOnce = true; // set the flag, allow this sending
            triggerSendMessage();
        });
    }

    modalElement.style.display = "flex";
}

function hideSSNWarningModal() {
    if (modalElement) {
        modalElement.style.display = "none";
    }
}

/**
 * when user clicks "Send anyway", actually trigger a sending
 * here we choose to click the ChatGPT send button
 */
function triggerSendMessage() {
    const sendButton = document.querySelector('button[data-testid="send-button"]');
    if (sendButton) {
        sendButton.click();
    } else {
        // fallback: simulate a real Enter key press in the input box
        const input = getInputElement();
        if (!input) return;

        const event = new KeyboardEvent("keydown", {
            key: "Enter",
            code: "Enter",
            keyCode: 13,
            which: 13,
            bubbles: true
        });
        input.dispatchEvent(event);
    }
}

/**
 * core: check if the current text contains SSN before sending
 * if yes, prevent the sending and show warning modal + log the time
 */
function handleBeforeSend(originalEvent) {
    // if user has confirmed to send, skip the check
    if (allowSendOnce) {
        allowSendOnce = false; // reset the flag
        return;
    }

    const text = getInputText().trim();
    if (!text) return;

    if (containsSSN(text)) {
        // prevent the current sending
        if (originalEvent) {
            originalEvent.preventDefault();
            originalEvent.stopPropagation();
            originalEvent.stopImmediatePropagation?.();
        }

        // log the time of "blocked"
        logBlockedAttempt();

        // show warning modal
        showSSNWarningModal();
    }
}

/**
 * listen to input events（just know the change, not intercept）
 */
function setupInputListeners() {
    const events = ["input", "paste", "compositionend"];
    events.forEach((evt) => {
        document.addEventListener(
            evt,
            (e) => {
                const input = getInputElement();
                if (!input) return;
                if (e.target === input || input.contains(e.target)) {
                    // here we just listen, not do anything,
                    // the real check is done before Enter / Send.
                    // console.log("ChatGPT input changed:", getInputText());
                }
            },
            true
        );
    });
}

/**
 * listen to Enter sending
 */
function setupEnterListener() {
    document.addEventListener(
        "keydown",
        (e) => {
            // only intercept normal Enter, not intercept Shift+Enter etc.
            if (e.key === "Enter" && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey) {
                if (e.isComposing) return; // don't intercept when input method is not finished
                handleBeforeSend(e);
            }
        },
        true // capture phase, prioritize over page's own listener
    );
}

/**
 * listen to click send button
 */
function setupSendButtonListener() {
    document.addEventListener(
        "click",
        (e) => {
            const target = e.target;
            if (!target) return;

            const sendButton = target.closest('button[data-testid="send-button"]');
            if (!sendButton) return;

            handleBeforeSend(e);
        },
        true
    );
}

/**
 * initialize
 */
function init() {
    setupInputListeners();
    setupEnterListener();
    setupSendButtonListener();
}

// maybe delayed loading, wait a bit
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
