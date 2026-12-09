import * as Y from 'yjs';
import { LocalRelay } from './local-provider.js';
import { createEditor } from './editor.js';

const BOT_INTERVAL_MS = 400;
const BOT_TEXT = 'x';
const LOG_LIMIT = 40;

const relay = new LocalRelay();
const peers = [relay.join('A'), relay.join('B')];
const logEl = document.getElementById('log');
const holdEl = document.getElementById('hold');
const statusEl = document.getElementById('status');

function log(line) {
  logEl.textContent = `${line}\n${logEl.textContent}`
    .split('\n')
    .slice(0, LOG_LIMIT)
    .join('\n');
}

const clients = peers.map((peer, i) =>
  createEditor({
    peer,
    parent: document.getElementById(`editor-${peer.name}`),
    color: i === 0 ? '#2563eb' : '#dc2626',
    onComposition: (e) => {
      log(`${peer.name} ${e.type} data=${JSON.stringify(e.data)}`);
      holdRemoteWhileComposing(peer, i, e.type);
    },
  }),
);

/** 완화안 실험: 조합 중에는 이 클라이언트로 들어오는 원격 업데이트를 붙잡았다가 조합이 끝나면 반영한다. */
function holdRemoteWhileComposing(peer, index, type) {
  if (!holdEl.checked) return;
  if (type === 'compositionstart') relay.hold(peer);
  if (type === 'compositionend') {
    setTimeout(() => {
      if (!clients[index].view.composing) relay.release(peer);
    });
  }
}

function botInsertPosition(text, where) {
  const caretA = clients[0].view.state.selection.main.head;
  if (where === 'start') return 0;
  if (where === 'end') return text.length;
  if (where === 'line-start') return text.lastIndexOf('\n', caretA - 1) + 1;
  if (where === 'composition-start')
    return clients[0].view.composing ? caretA - 1 : caretA;
  return caretA;
}

let botTimer = null;
function toggleBot() {
  if (botTimer) {
    clearInterval(botTimer);
    botTimer = null;
    return false;
  }
  botTimer = setInterval(() => {
    const where = document.getElementById('bot-where').value;
    const { ytext } = clients[1];
    ytext.insert(botInsertPosition(ytext.toString(), where), BOT_TEXT);
  }, BOT_INTERVAL_MS);
  return true;
}

function refreshStatus() {
  const [a, b] = clients.map((c) => c.view.state.doc.toString());
  const same =
    a === b &&
    a === clients[0].ytext.toString() &&
    b === clients[1].ytext.toString();
  statusEl.textContent = same ? '두 클라이언트 일치' : '불일치';
  statusEl.dataset.ok = String(same);
}
setInterval(refreshStatus, BOT_INTERVAL_MS);

document.getElementById('bot').addEventListener('click', (e) => {
  e.target.textContent = toggleBot()
    ? '원격 봇 멈춤'
    : '원격 봇 시작 (B가 0.4초마다 x 입력)';
});
document.getElementById('pause').addEventListener('click', () => relay.pause());
document.getElementById('flush').addEventListener('click', () => relay.flush());

window.spike = { Y, relay, peers, clients, log, holdEl };
