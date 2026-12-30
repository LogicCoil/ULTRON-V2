# ULTRON-V2

ULTRON is a voice-enabled personal AI chat app powered by Google Gemini. It runs in your browser with no build step.

## Run it

Serve this folder over localhost (needed for microphone permissions), for example:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000` and select the settings icon to add a Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey).

## Features

- Gemini chat with conversation context and suggested prompts
- Speech input and spoken responses in browsers that support the Web Speech API
- Chat history and API key saved in the current browser's local storage
- Responsive layout for desktop and mobile

## Privacy and limitations

Your API key is stored in this browser's local storage and sent directly to Google's Gemini API when you send a message. Chat history stays in this browser and is included in later requests for conversation context. Do not use this app on a shared or untrusted device. Voice input depends on browser support and permission; browser speech recognition may use the browser vendor's speech service.

ULTRON cannot control your device, access local files, or perform actions outside this chat. The API key is used in client-side code, so this is a personal-use starter app—not a secure multi-user deployment. For public hosting, put Gemini requests behind a server that protects the API key.
