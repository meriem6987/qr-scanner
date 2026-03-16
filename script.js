let stream = null;
let rafId  = null;
let lastResult     = null;
let lastResultTime = 0;

const video      = document.getElementById('cam');
const canvas     = document.getElementById('overlay');
const ctx        = canvas.getContext('2d');
const dot        = document.getElementById('status-dot');
const statusText = document.getElementById('status-text');
const resultsEl  = document.getElementById('results');
const btnStart   = document.getElementById('btn-start');
const btnStop    = document.getElementById('btn-stop');
const overlayMsg = document.getElementById('overlay-msg');

function setStatus(msg, color) {
  statusText.textContent = msg;
  dot.style.background   = color;
}

async function startScan() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    video.srcObject = stream;
    btnStart.disabled = true;
    btnStop.disabled  = false;
    overlayMsg.style.display = 'none';
    setStatus('Scan en cours...', '#22c55e');
    rafId = requestAnimationFrame(tick);
  } catch (err) {
    setStatus('Caméra refusée', '#ef4444');
    overlayMsg.style.display = 'flex';
  }
}

function stopScan() {
  if (stream) stream.getTracks().forEach(t => t.stop());
  if (rafId)  cancelAnimationFrame(rafId);
  stream = null;
  rafId  = null;
  btnStart.disabled = false;
  btnStop.disabled  = true;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  setStatus('Arrêté', '#555');
}

function tick() {
  if (!stream) return;
  if (video.readyState === video.HAVE_ENOUGH_DATA) {
    const w = video.videoWidth;
    const h = video.videoHeight;
    canvas.width  = w;
    canvas.height = h;

    const tmp    = document.createElement('canvas');
    tmp.width    = w;
    tmp.height   = h;
    const tmpCtx = tmp.getContext('2d');
    tmpCtx.drawImage(video, 0, 0, w, h);

    const imageData = tmpCtx.getImageData(0, 0, w, h);
    const code      = jsQR(imageData.data, w, h, { inversionAttempts: 'dontInvert' });

    ctx.clearRect(0, 0, w, h);

    if (code) {
      drawBox(code.location);
      const now = Date.now();
      if (code.data !== lastResult || now - lastResultTime > 4000) {
        lastResult     = code.data;
        lastResultTime = now;
        addResult(code.data);
      }
    }
  }
  rafId = requestAnimationFrame(tick);
}

function drawBox(loc) {
  ctx.strokeStyle = '#22c55e';
  ctx.lineWidth   = 3;
  ctx.beginPath();
  ctx.moveTo(loc.topLeftCorner.x,     loc.topLeftCorner.y);
  ctx.lineTo(loc.topRightCorner.x,    loc.topRightCorner.y);
  ctx.lineTo(loc.bottomRightCorner.x, loc.bottomRightCorner.y);
  ctx.lineTo(loc.bottomLeftCorner.x,  loc.bottomLeftCorner.y);
  ctx.closePath();
  ctx.stroke();
}

function addResult(data) {
  const isUrl = /^https?:\/\//i.test(data);
  const time  = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const card  = document.createElement('div');
  card.className = 'result-card';
  card.innerHTML = `
    <div class="result-value">
      ${isUrl ? `<a href="${escHtml(data)}" target="_blank">${escHtml(data)}</a>` : escHtml(data)}
    </div>
    <div class="result-meta">
      <span>${isUrl ? 'URL' : 'Texte'}</span>
      <span>${time}</span>
    </div>
  `;
  resultsEl.prepend(card);
  if (resultsEl.children.length > 10) resultsEl.lastChild.remove();
}

function escHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}