// Traffic-source + campaign tracking.
// Captures where a visitor came from (UTM tags or referrer) on the first page view,
// keeps it for the session, and attaches it to every event we send.
// Works with Plausible (window.plausible) or GA4 (window.gtag) if either is installed;
// otherwise it only logs to the console, so nothing breaks before analytics is set up.
//
// Campaign link format (use a different utm_campaign per campaign):
//   https://laduje.pl/?utm_source=facebook&utm_medium=social&utm_campaign=grupa-ev-warszawa

(function () {
  const KEY = "ladujepl_source";
  const params = new URLSearchParams(location.search);

  let source = JSON.parse(sessionStorage.getItem(KEY) || "null");
  if (!source) {
    let ref = "";
    try { ref = document.referrer ? new URL(document.referrer).hostname : ""; } catch (e) {}
    source = {
      utm_source: params.get("utm_source") || ref || "direct",
      utm_medium: params.get("utm_medium") || (ref ? "referral" : "none"),
      utm_campaign: params.get("utm_campaign") || "",
      landing: location.pathname
    };
    sessionStorage.setItem(KEY, JSON.stringify(source));
  }

  function track(name, props) {
    const data = Object.assign({}, source, props || {});
    if (window.plausible) window.plausible(name, { props: data });
    if (window.gtag) window.gtag("event", name, data);
    if (!window.plausible && !window.gtag) console.debug("[track]", name, data);
  }

  window.ladujeTrack = track;
  track("visit");

  // Clicks on partner offers (the money clicks), with the visitor's source attached.
  document.addEventListener("click", function (e) {
    const a = e.target.closest('a[href^="go.html"]');
    if (a) track("partner_click", { partner: new URL(a.href).searchParams.get("p") });
  });

  // Which help topics people open = which charging problems they actually have.
  document.addEventListener("toggle", function (e) {
    if (e.target.tagName === "DETAILS" && e.target.open) {
      track("help_open", { topic: e.target.querySelector("summary").textContent.trim() });
    }
  }, true);
})();
