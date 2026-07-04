console.log("Background alive");

const MODEL = "gemini-2.5-flash-lite";

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type !== "autocomplete") {
        sendResponse({ error: "bad_type" });
        return;
    }

    handleAutocomplete(message.text)
        .then((result) => {
            sendResponse({ completion: result || "" });
        })
        .catch((err) => {
            sendResponse({ completion: "", error: String(err) });
        });

    return true; // keep port open
});

let cooldownUntil = 0;

async function handleAutocomplete(text) {
    if (!text) throw new Error("EMPTY");

    if (Date.now() < cooldownUntil) {
        throw new Error("COOLDOWN");
    }

    const { apikey } = await chrome.storage.sync.get(["apikey"]);
    if (!apikey) throw new Error("NO_KEY");

    const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${apikey}`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                contents: [{
                    parts: [{ text: text }]
                }],
                generationConfig: {
                    maxOutputTokens: 40,
                    temperature: 0.4
                }
            })
        }
    );

    if (res.status === 429) {
        cooldownUntil = Date.now() + 10000;
        throw new Error("RATE_LIMIT");
    }

    if (!res.ok) {
        throw new Error("API_FAIL_" + res.status);
    }

    const data = await res.json();

    return data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
}