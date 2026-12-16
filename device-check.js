// Phones and tablets are refused before anything starts (nothing is assigned or saved).
// User agent catches phones and most tablets; iPads since iPadOS 13 call themselves "Macintosh"
// (caught by touch points: Macs have none); Android tablets in "desktop site" mode are caught by
// having only a touch pointer (touchscreen laptops also have a mouse/trackpad, so they pass).
// Phones in any mode have a screen under 500 CSS px on the short side; computers never do.
function deviceInfo() {
  const mm = (q) => !!(window.matchMedia && window.matchMedia(q).matches);
  return { ua: navigator.userAgent || "", uaMobile: !!(navigator.userAgentData && navigator.userAgentData.mobile),
    touch: navigator.maxTouchPoints || 0, coarse: mm("(pointer: coarse)"), anyFine: mm("(any-pointer: fine)"),
    w: screen.width, h: screen.height };
}
function phoneOrTabletReason() {
  const d = deviceInfo();
  if (/Android|iPhone|iPad|iPod|Mobile|Tablet|Silk|Kindle|PlayBook|BlackBerry|IEMobile|Opera Mini|FBAN|FBAV|Instagram|WhatsApp/i.test(d.ua)) return "user agent";
  if (d.uaMobile) return "userAgentData.mobile";
  if (/Macintosh/.test(d.ua) && d.touch > 1) return "iPad/iPhone in desktop mode";
  if (Math.min(d.w, d.h) < 500) return "phone-sized screen";
  if (d.touch > 0 && d.coarse && !d.anyFine) return "touch only, no mouse/touchpad";
  return "";
}
function isPhoneOrTablet() { return phoneOrTabletReason() !== ""; }
