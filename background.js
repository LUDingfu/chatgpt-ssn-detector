// message: { type: 'LOG_SSN_BLOCK', timestamp: number }
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === "LOG_SSN_BLOCK") {
        const ts = message.timestamp || Date.now();

        chrome.storage.local.get({ ssnBlocks: [] }, (data) => {
            const blocks = Array.isArray(data.ssnBlocks) ? data.ssnBlocks : [];
            blocks.push(ts);
            chrome.storage.local.set({ ssnBlocks: blocks });
        });
    }
});
