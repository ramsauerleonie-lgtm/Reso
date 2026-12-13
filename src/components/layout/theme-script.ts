/**
 * Runs in <head> before first paint: applies the saved appearance and accessibility preferences
 * (localStorage only – these are device settings, no personal data on the server).
 */
export const THEME_STORAGE_KEY = "reso-theme";
export const A11Y_STORAGE_KEY = "reso-a11y";

export const themeScript = `(function(){try{var d=document.documentElement;var t=localStorage.getItem("${THEME_STORAGE_KEY}")||"system";var dark=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);d.classList.toggle("dark",dark);d.style.colorScheme=dark?"dark":"light";var a=JSON.parse(localStorage.getItem("${A11Y_STORAGE_KEY}")||"{}");if(a.textSize)d.setAttribute("data-text-size",a.textSize);if(a.handFont===false)d.setAttribute("data-hand-font","off")}catch(e){}})()`;
