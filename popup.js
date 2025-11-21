function formatTimestamp(ts) {
    try {
        return new Date(ts).toLocaleString();
    } catch (e) {
        return String(ts);
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const statusEl = document.getElementById("status");
    const logsContainer = document.getElementById("logs");
    const logSection = document.getElementById("log-section");

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const tab = tabs && tabs[0];
        const url = tab?.url || "";

        const isChatGPT =
            /^https:\/\/chat\.openai\.com\//.test(url) ||
            /^https:\/\/chatgpt\.com\//.test(url);

        if (!isChatGPT) {
            statusEl.textContent = "This extension only supports ChatGPT.";
            logSection.style.display = "none";
            return;
        }

        statusEl.textContent = "Status: Active on ChatGPT";

        chrome.storage.local.get({ ssnBlocks: [] }, (data) => {
            const blocks = Array.isArray(data.ssnBlocks) ? data.ssnBlocks : [];
            if (!blocks.length) {
                logsContainer.innerHTML =
                    '<li class="muted">No SSN blocks detected yet.</li>';
            } else {
                logSection.style.display = "block";
                logsContainer.innerHTML = "";
                blocks.forEach((ts) => {
                    const li = document.createElement("li");
                    li.textContent = formatTimestamp(ts);
                    logsContainer.appendChild(li);
                });
            }
        });
    });
});
