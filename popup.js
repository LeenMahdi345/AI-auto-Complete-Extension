const input = document.getElementById("apikey");
const status = document.getElementById("status");

chrome.storage.sync.get(["apikey"], (result) => {
    input.value = result.apikey || "";
});

document.getElementById("save").addEventListener("click", () => {
    const key = input.value.trim();
    chrome.storage.sync.set({ apikey: key }, () => {
        status.textContent = "تم الحفظ ✓";
        setTimeout(() => (status.textContent = ""), 2000);
    });
});