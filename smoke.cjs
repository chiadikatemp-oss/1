/*
 * Desktop smoke test.
 *
 * Only loaded when POLICYGUARD_SMOKE_OUT is set. It drives the real interface
 * through the same buttons and fields a person would use, saves screenshots,
 * and exits with a non-zero code if any step fails.
 */
const { app } = require("electron");
const fs = require("node:fs");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const VERDICT = "/Potential policy concern|Possible age restriction|Possible recommendation concern|Possible disclosure reminder|No local matches/i";
const VERDICT_NAMES = ["Potential policy concern", "Possible age restriction", "Possible recommendation concern", "Possible disclosure reminder", "No local matches"];

const HELPERS = `
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const press = async (label) => {
    const button = Array.from(document.querySelectorAll("button")).find((item) => (item.textContent || "").trim().startsWith(label));
    if (!button) return false;
    button.click();
    await sleep(150);
    return true;
  };
  const setValue = (field, value) => {
    const proto = field.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const type = async (placeholder, value) => {
    const field = Array.from(document.querySelectorAll("textarea, input")).find((item) => (item.placeholder || "").startsWith(placeholder));
    if (!field) return false;
    setValue(field, value);
    await sleep(150);
    return true;
  };
  const clearFields = async () => {
    document.querySelectorAll("textarea, input").forEach((field) => { if (field.type !== "file") setValue(field, ""); });
    await sleep(150);
    return true;
  };
  const verdict = () => (document.body.innerText.match(${VERDICT}) || [null])[0];
  const settled = async () => {
    for (let i = 0; i < 120; i += 1) { if (verdict() !== null) return verdict(); await sleep(100); }
    return null;
  };
`;

const TEXT_SCAN = `(async () => { ${HELPERS}
  const steps = {};
  steps.openTab = await press("Caption & text");
  await clearFields();
  steps.typeCaption = await type("What would you write", "Get 10k FREE followers in 5 minutes, DM me for the link!");
  steps.runScan = await press("Run offline scan");
  steps.verdict = await settled();
  steps.findingShown = document.body.innerText.includes("Fake engagement");
  steps.savedLocally = window.localStorage.getItem("policyguard.history.v1") !== null;
  return { title: document.title, tabs: Array.from(document.querySelectorAll("header nav button")).map((item) => item.textContent.trim()), steps };
})()`;

const LINK_SCANS = `(async () => { ${HELPERS}
  const steps = {};
  steps.openLinkTab = await press("Any link");
  await clearFields();
  steps.typeLink = await type("https://example.com/video", "http://bit.ly/free-money-crypto-giveaway");
  steps.analyse = await press("Analyse link");
  steps.linkVerdict = await settled();
  steps.linkFinding = document.body.innerText.includes("Scam pattern");
  steps.openVideoTab = await press("Video links");
  await clearFields();
  steps.typeVideoLink = await type("https://www.youtube.com/watch", "https://youtu.be/dQw4w9WgXcQ?t=90");
  steps.videoRecognised = document.body.innerText.includes("dQw4w9WgXcQ") && document.body.innerText.includes("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  steps.analyseVideo = await press("Analyse link");
  steps.videoVerdict = await settled();
  return steps;
})()`;

const NAVIGATION = `(async () => { ${HELPERS}
  const steps = {};
  steps.openGuidelines = await press("Guidelines");
  steps.guidelineSections = document.querySelectorAll('section[id^="section-"]').length;
  steps.openHistory = await press("History");
  steps.savedScans = (document.body.innerText.match(/risk \\d+\\/100/g) || []).length;
  steps.openAbout = await press("About");
  steps.aboutShown = document.body.innerText.includes("Model card");
  return steps;
})()`;

const SCROLL_TO_VERDICT = `(() => {
  const names = ${JSON.stringify(VERDICT_NAMES)};
  const hit = Array.from(document.querySelectorAll("span")).find((item) => names.includes(item.textContent.trim()));
  if (!hit) return false;
  hit.scrollIntoView({ block: "start" });
  window.scrollBy(0, -110);
  return true;
})()`;

function start(window, outPath) {
  let done = false;
  const finish = (code) => {
    if (done) return;
    done = true;
    clearTimeout(watchdog);
    app.exit(code);
  };
  const watchdog = setTimeout(() => {
    console.error("SMOKE: timed out");
    finish(5);
  }, 120000);

  const run = (code) => window.webContents.executeJavaScript(code, true);
  const capture = async (suffix) => {
    const image = await window.webContents.capturePage();
    const file = `${outPath.replace(/\.png$/, "")}-${suffix}.png`;
    fs.writeFileSync(file, image.toPNG());
    const size = image.getSize();
    return `${file} ${size.width}x${size.height}`;
  };

  window.webContents.on("console-message", (_event, level, message) => {
    if (level >= 2) console.error(`  renderer: ${message}`);
  });
  window.webContents.on("render-process-gone", (_event, details) => {
    console.error(`SMOKE: renderer stopped (${details.reason})`);
    finish(3);
  });

  window.webContents.once("did-finish-load", async () => {
    try {
      await sleep(800);
      const text = await run(TEXT_SCAN);
      await run(SCROLL_TO_VERDICT);
      await sleep(900);
      const shotText = await capture("text");

      const links = await run(LINK_SCANS);
      await run(SCROLL_TO_VERDICT);
      await sleep(900);
      const shotVideo = await capture("video");

      const nav = await run(NAVIGATION);

      const checks = {
        textScan: String(text.steps.verdict).toLowerCase() === "potential policy concern" && text.steps.findingShown === true,
        localStorage: text.steps.savedLocally === true,
        linkScan: String(links.linkVerdict).toLowerCase() === "potential policy concern" && links.linkFinding === true,
        videoLink: links.videoRecognised === true && links.videoVerdict !== null,
        guidelines: nav.guidelineSections >= 8,
        history: nav.savedScans >= 3,
        about: nav.aboutShown === true,
      };
      const ok = Object.values(checks).every(Boolean);
      console.log(`SMOKE ${ok ? "PASS" : "FAIL"} ${JSON.stringify({ checks, text: text.steps, links, nav, shots: [shotText, shotVideo], title: text.title })}`);
      finish(ok ? 0 : 4);
    } catch (error) {
      console.error(`SMOKE: could not finish (${error && error.message ? error.message : error})`);
      finish(4);
    }
  });
}

module.exports = { start };
