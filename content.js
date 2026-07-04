console.log("AI Autocomplete — FINAL STABLE MODE");

let activeEl = null;
let suggestion = "";
let debounceTimer = null;
let isRequesting = false;

const cache = new Map();

const MIN_CHARS = 3;
const DEBOUNCE_MS = 250;

/* ===================== GHOST ===================== */

const ghost = document.createElement("div");
ghost.className = "aiSuggestionGhost";

ghost.style.position = "absolute";
ghost.style.pointerEvents = "none";
ghost.style.zIndex = "999999";
ghost.style.color = "rgba(150,150,150,0.6)";
ghost.style.whiteSpace = "pre";
ghost.style.fontFamily = "inherit";
ghost.style.fontSize = "inherit";

document.documentElement.appendChild(ghost);

function hideGhost() {
    ghost.style.display = "none";
}

/* ===================== HELPERS ===================== */

function isTextInput(el) {
    return el && (el.tagName === "TEXTAREA" || el.tagName === "INPUT");
}

function isEditable(el) {
    return (
        el &&
        (
            el.tagName === "TEXTAREA" ||
            (el.tagName === "INPUT" &&
                /text|search|url|email|password/i.test(el.type || "")) ||
            el.isContentEditable
        )
    );
}

function getText(el) {
    return isTextInput(el) ? el.value : el.innerText || "";
}

/* ===================== POSITION ===================== */

function renderGhost(text) {
    if (!activeEl || !text) {
        hideGhost();
        return;
    }

    const rect = activeEl.getBoundingClientRect();
    const style = getComputedStyle(activeEl);

    ghost.style.display = "block";

    ghost.textContent = text;

    ghost.style.top = rect.top + window.scrollY + "px";
    ghost.style.left = rect.left + window.scrollX + "px";

    ghost.style.width = rect.width + "px";
    ghost.style.height = rect.height + "px";

    ghost.style.padding = style.padding;
    ghost.style.lineHeight = style.lineHeight;
}

/* ===================== FOCUS ===================== */

document.addEventListener("focusin", (e) => {
    if (isEditable(e.target)) {
        activeEl = e.target;
    }
});

document.addEventListener("focusout", () => {
    activeEl = null;
    suggestion = "";
    hideGhost();
});

/* ===================== INPUT ===================== */

document.addEventListener("input", () => {
    if (!activeEl) return;

    const text = getText(activeEl);

    suggestion = "";
    hideGhost();

    if (text.trim().length < MIN_CHARS) return;

    clearTimeout(debounceTimer);

    debounceTimer = setTimeout(() => {
        requestAI(text);
    }, DEBOUNCE_MS);
});

/* ===================== KEY ===================== */

document.addEventListener("keydown", (e) => {
    if (!activeEl) return;

    if (e.key === "Tab" && suggestion) {
        e.preventDefault();

        if (isTextInput(activeEl)) {
            const start = activeEl.selectionStart;
            const end = activeEl.selectionEnd;

            activeEl.setRangeText(suggestion, start, end, "end");
        } else {
            document.execCommand("insertText", false, suggestion);
        }

        suggestion = "";
        hideGhost();
    }

    if (e.key === "Escape") {
        suggestion = "";
        hideGhost();
    }
});

/* ===================== AI ===================== */

function requestAI(text) {
    const clean = text.trim();

    if (clean.length < MIN_CHARS) return;

    if (cache.has(clean)) {
        suggestion = cache.get(clean);
        renderGhost(suggestion);
        return;
    }

    if (!chrome?.runtime?.id) return;

    if (isRequesting) return;

    isRequesting = true;

    let finished = false;

    const timeout = setTimeout(() => {
        isRequesting = false;
        finished = true;
    }, 7000);

    try {
        chrome.runtime.sendMessage(
            { type: "autocomplete", text: clean },
            (res) => {
                clearTimeout(timeout);

                if (finished) return;

                const err = chrome.runtime.lastError;
                if (err) return;

                isRequesting = false;

                if (!res || res.error) return;

                const result = (res.completion || "").trim();
                if (!result) return;

                cache.set(clean, result);

                if (!activeEl || getText(activeEl).trim() !== clean) return;

                suggestion = result;
                renderGhost(suggestion);
            }
        );
    } catch (e) {
        isRequesting = false;
    }
}