# ChatGPT SSN Detector

A Chrome extension that detects and prevents accidental submission of Social Security Numbers (SSN) to ChatGPT.

## Features

- **ChatGPT Only**: Extension only activates on ChatGPT pages
- **SSN Detection**: Detects SSN format (123-45-6789)
- **Non-Intrusive Monitoring**: Monitors input without blocking typing
- **Smart Interception**: Only blocks when user attempts to send (Enter key or Send button)
- **User Confirmation**: Shows warning modal with two options:
  - **Send Anyway**: Bypasses the check and sends the message
  - **Cancel**: Cancels the submission
- **Privacy-First Logging**: Only logs timestamps of blocked attempts (no content stored)
- **Activity Dashboard**: View blocking history in the extension popup

## How It Works

1. User types in ChatGPT input box (no interruption)
2. When pressing Enter or clicking Send button:
   - Extension checks for SSN pattern
   - If SSN detected → blocks sending and shows warning modal
   - If no SSN → message sends normally
3. User can choose to:
   - **Send Anyway**: Message will be sent to ChatGPT
   - **Cancel**: Message will not be sent
4. Each blocked attempt is logged with timestamp only

## Popup Interface

- **On ChatGPT pages**: Shows "Active" status and list of blocked attempts with timestamps
- **On other websites**: Shows "This extension only supports ChatGPT."

## Project Structure

```
chatgpt-ssn-detector/
├── manifest.json         # Extension configuration
├── background.js         # Handles messages and stores timestamps
├── contentScript.js      # Core detection logic (runs on ChatGPT)
├── popup.html           # Extension popup UI
└── popup.js             # Popup logic and display
```

### File Descriptions

- **manifest.json**: Extension configuration and permissions
- **background.js**: Receives blocking events and stores timestamps in `chrome.storage.local`
- **contentScript.js**: Core logic - detects SSN, intercepts sending, shows warning modal
- **popup.html**: UI displayed when clicking extension icon (shows status and logs)
- **popup.js**: Handles popup display logic based on current page
