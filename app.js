const ENDPOINT = "https://speed.cloudflare.com/__down";
const MIN_SCALE = 0.03;
const MAX_SCALE = 1000;

const CAPABILITIES = [
  { speed: 0.03, label: "Send text messages", verdict: "Enough for simple messages" },
  { speed: 0.1, label: "Make a voice call", verdict: "Enough for internet voice calls" },
  { speed: 0.7, label: "Watch video at 360p", verdict: "Enough for basic video" },
  { speed: 1.2, label: "Join an HD video call", verdict: "Enough for one-to-one HD calls" },
  { speed: 2.5, label: "Watch YouTube at 720p", verdict: "Enough for HD video" },
  { speed: 5, label: "Stream video at 1080p", verdict: "Great for Full HD streaming" },
  { speed: 15, label: "Stream Netflix in 4K", verdict: "Great for 4K streaming" },
  { speed: 50, label: "Stream, call & game", verdict: "Plenty for a busy household" },
  { speed: 100, label: "Download big games fast", verdict: "Fast, even with several people online" },
  { speed: 500, label: "Do everything at once", verdict: "Exceptionally fast" },
];

const body = document.body;
const button = document.querySelector("#test-button");
const buttonLabel = button.querySelector(".button-label");
const reading = document.querySelector("#reading");
const status = document.querySelector("#status");
const verdict = document.querySelector("#verdict");
const scaleFill = document.querySelector("#scale-fill");
const scaleTip = document.querySelector("#scale-tip");
const milestoneList = document.querySelector("#milestones");
const currentCapability = document.querySelector("#current-capability");

let running = false;
let displaySpeed = 0;
let targetSpeed = 0;
let animationFrame = 0;

function scalePosition(speed) {
  if (!speed || speed <= MIN_SCALE) return 0;
  const normalized = (Math.log10(speed) - Math.log10(MIN_SCALE)) /
    (Math.log10(MAX_SCALE) - Math.log10(MIN_SCALE));
  return Math.max(0, Math.min(100, normalized * 100));
}

function formatSpeed(speed) {
  if (speed < 1) return speed.toFixed(2);
  if (speed < 10) return speed.toFixed(1);
  return Math.round(speed).toLocaleString();
}

function bestCapability(speed) {
  return [...CAPABILITIES].reverse().find((item) => speed >= item.speed) ?? null;
}

function renderScale(speed) {
  const position = scalePosition(speed);
  scaleFill.style.transform = `scaleY(${position / 100})`;
  scaleTip.style.bottom = `${position}%`;
  const active = bestCapability(speed);
  currentCapability.textContent = active?.label ?? "Checking the basics";
  document.querySelectorAll(".milestone").forEach((node) => {
    node.classList.toggle("reached", speed >= Number(node.dataset.speed));
  });
}

function renderMilestones() {
  const fragment = document.createDocumentFragment();
  CAPABILITIES.forEach((item) => {
    const li = document.createElement("li");
    li.className = "milestone";
    li.dataset.speed = String(item.speed);
    li.style.setProperty("--position", scalePosition(item.speed).toFixed(2));
    li.innerHTML = `<span class="milestone-name">${item.label}</span><span class="milestone-speed">${formatSpeed(item.speed)}</span>`;
    fragment.append(li);
  });
  milestoneList.append(fragment);
}

function animateReading() {
  const gap = targetSpeed - displaySpeed;
  displaySpeed += gap * (Math.abs(gap) > 10 ? 0.1 : 0.16);
  if (Math.abs(gap) < 0.005) displaySpeed = targetSpeed;
  reading.textContent = formatSpeed(Math.max(0, displaySpeed));
  renderScale(displaySpeed);
  if (running || Math.abs(gap) >= 0.005) {
    animationFrame = requestAnimationFrame(animateReading);
  }
}

function setTarget(speed) {
  if (!Number.isFinite(speed) || speed < 0) return;
  targetSpeed = speed;
}

async function downloadRound(bytesPerRequest, connections, signal, onSample) {
  let totalBytes = 0;
  let firstByteAt = 0;
  let lastByteAt = 0;

  const download = async () => {
    const url = `${ENDPOINT}?bytes=${Math.round(bytesPerRequest)}&cache=${crypto.randomUUID()}`;
    const response = await fetch(url, { cache: "no-store", signal });
    if (!response.ok || !response.body) throw new Error(`Test server returned ${response.status}`);
    const reader = response.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const now = performance.now();
      if (!firstByteAt) firstByteAt = now;
      lastByteAt = now;
      totalBytes += value.byteLength;
      const elapsed = (now - firstByteAt) / 1000;
      if (elapsed > 0.08) onSample((totalBytes * 8) / elapsed / 1_000_000);
    }
  };

  await Promise.all(Array.from({ length: connections }, download));
  const seconds = Math.max(0.001, (lastByteAt - firstByteAt) / 1000);
  return (totalBytes * 8) / seconds / 1_000_000;
}

function adaptivePlan(estimate) {
  const connections = estimate < 2 ? 2 : estimate < 8 ? 3 : 4;
  const targetBytes = (Math.max(estimate, 0.1) * 1_000_000 / 8) * 5.5;
  const bytesPerRequest = Math.max(30_000, Math.min(50_000_000, targetBytes / connections));
  return { connections, bytesPerRequest };
}

async function runTest() {
  if (running) return;
  running = true;
  body.classList.remove("has-result");
  body.classList.add("is-testing");
  button.disabled = true;
  buttonLabel.textContent = "Testing…";
  verdict.textContent = "";
  status.textContent = "Finding a nearby test server…";
  displaySpeed = 0;
  targetSpeed = 0;
  cancelAnimationFrame(animationFrame);
  animationFrame = requestAnimationFrame(animateReading);

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 30_000);

  try {
    const warmup = await downloadRound(30_000, 1, controller.signal, setTarget);
    status.textContent = "Warming up the connection…";

    let calibration = warmup;
    if (warmup >= 1) {
      const calibrationBytes = warmup > 40 ? 5_000_000 : warmup > 5 ? 1_000_000 : 250_000;
      const calibrationConnections = warmup > 2 ? 2 : 1;
      calibration = await downloadRound(calibrationBytes, calibrationConnections, controller.signal, setTarget);
    }

    status.textContent = "Calibrating your download speed…";
    const plan = adaptivePlan(Math.max(warmup, calibration));
    const result = await downloadRound(plan.bytesPerRequest, plan.connections, controller.signal, setTarget);

    setTarget(result);
    const capability = bestCapability(result);
    status.textContent = "Download speed right now";
    verdict.textContent = capability?.verdict ?? "This connection may struggle with everyday tasks";
    buttonLabel.textContent = "Test again";
    body.classList.remove("is-testing");
    body.classList.add("has-result");
  } catch (error) {
    const offline = !navigator.onLine;
    status.textContent = offline ? "You appear to be offline." : "We couldn’t complete the test.";
    verdict.textContent = offline ? "Reconnect, then try again." : "The test server may be unavailable. Please try once more.";
    buttonLabel.textContent = "Try again";
    body.classList.remove("is-testing");
    body.classList.add("has-result");
    console.error(error);
  } finally {
    window.clearTimeout(timeout);
    running = false;
    button.disabled = false;
  }
}

renderMilestones();
button.addEventListener("click", runTest);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js"));
}
