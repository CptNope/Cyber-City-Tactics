/* Cyber City Tactics · src/js/modes/net.js
 * Online co-op: two browsers, any mode (the Arena, the campaign, the Sprawl, jobs; training to watch).
 *
 * Connecting: WebRTC peer to peer. Normally through the lobby (server/, a Cloudflare Worker): the host
 * posts its connection offer and gets a five-letter room code, the friend fetches the offer by code and
 * posts an answer, and the host polls for it. The lobby also hands out TURN relay passes for networks that
 * block direct connections. With no lobby (?lobby=off, or it can't be reached) the two swap long codes by
 * hand instead: the offer and answer compressed and base64'd. Either way the game itself is peer to peer.
 *
 * Playing: the host's game is the real one. It runs the simulation as usual with the friend as runner 2:
 * the friend's browser sends its buttons (held flags plus a press counter per button, so a quick tap is
 * never lost between packets) and the host feeds them into INP[1]. About 30 times a second the host sends
 * a snapshot: only the entity fields that changed since the last one, the projectiles, new particles,
 * floating text and effects, the sounds that played and the song. The friend's browser runs no game logic;
 * it eases entities toward each snapshot, ticks the cosmetic bits itself and draws with the normal renderer.
 *
 * Scope: once connected the host gets a hub (it stands in for the title) and starts anything; the friend joins
 * it as runner 2 (netHostTick adds them). The host runs the menus, shops and briefings while the friend sees
 * what they're doing; the friend's own character sheet sends its point, skill and gear clicks to the host
 * (netRemoteAct), which runs them as runner 2. Training stays solo.
 * Loaded as a classic script: every file shares one global scope, in the order listed in index.html. */
'use strict';
const NET_ICE = [{ urls: 'stun:stun.cloudflare.com:3478' }];
// The lobby (server/worker.js on Cloudflare): short room codes instead of long ones, and relay passes (TURN)
// for networks that block direct connections. Empty means long codes only. ?lobby=URL overrides it.
const NET_LOBBY = 'https://cct-lobby.jca2016satx.workers.dev';
const NET_MAX_MSG = 1 << 20; // a full snapshot is a few tens of KB; anything past a megabyte isn't ours
const NET_ROOM_RE = /^[A-HJ-NP-Za-hj-np-z2-9]{5}$/;
const NET_ACTS = [
  'left',
  'right',
  'up',
  'down',
  'punch',
  'kick',
  'jump',
  'gun',
  'spell',
  'dodge',
  'swap',
  'item',
  'special'
];
// G fields the friend's screen never needs: sent another way, the host's own menus and choices, or local
// render caches. Everything else in G is mirrored, so any mode (Arena, the campaign, the Sprawl) just works.
const NET_GDENY = new Set([
  'ents',
  'projs',
  'parts',
  'texts',
  'fx',
  'picks',
  'props',
  'rain',
  'bg',
  'mode',
  'ret',
  'pendArch',
  'pendDiff',
  'pendMuts',
  'pendCoat',
  'pendTrail',
  'rebind',
  'showKeys',
  'booted',
  'sheetIdx',
  'sheetTab',
  'tree',
  'justLearned',
  'seedPre',
  'seedErr',
  'rngW',
  'rngP',
  'run',
  'tipQ',
  'pcamX',
  'hack',
  'arenaSeed',
  'shopSig'
]);
// what the friend sees while the host is in each menu
const NET_WAIT = {
  title: 'Your partner is choosing what to play.',
  nethub: 'Your partner is choosing what to play.',
  online: 'Your partner is choosing what to play.',
  pick: 'Your partner is setting up a campaign run.',
  arenapick: 'Your partner is setting up an Arena run.',
  worldpick: 'Your partner is heading out into the Sprawl.',
  trainpick: 'Your partner is choosing what to play.',
  trainoffer: 'Your partner is choosing what to play.',
  settings: 'Your partner is changing settings.',
  codex: 'Your partner is reading the Codex.',
  start: 'Joining…',
  brief: 'Your partner is reading the job briefing.',
  perk: 'Your partner is picking a perk for the team.',
  pause: 'Your partner paused the game.',
  sheet: 'Your partner is on the character sheet.',
  npc: 'Your partner is talking to someone in the Den.',
  shop: 'Your partner is shopping.',
  trader: 'Your partner is haggling with Sable.',
  locker: 'Your partner is in the locker.',
  safe: 'Your partner is cracking a safe.',
  bcard: 'Your partner is sizing up a building.',
  map: 'Your partner is looking at the block map.',
  hack: 'Your partner is hacking a terminal.',
  over: 'Out of lives. Your partner can retry or head back.',
  wiped: 'Wiped out. Your partner can retry or head back.',
  win: 'The campaign is done. Nice work.',
  jobs: 'Your partner is picking a job.',
  driveover: 'The run is over. Your partner can ride it again or pick another job.',
  stealthover: 'The job is over. Your partner can fly it again or pick another job.',
  flightover: 'The flight is over. Your partner can fly it again or pick another job.',
  parkover: 'The chase is over. Your partner can run it again or pick another job.',
  heistplan: 'Your partner is picking a way into the Kagemori tower.',
  heistnext: 'Stage clear. Your partner is ready when you are.',
  heistover: 'The heist is over. Your partner can plan another.',
  gauntpick: 'Your partner is setting up a Gauntlet run.',
  gauntover: 'The Gauntlet run is over. Your partner can run it again.',
  modes: 'Your partner is choosing what to play.',
  rushpick: 'Your partner is setting up a boss rush.',
  rushover: 'The boss rush is over. Your partner can run it again.',
  nightpick: 'Your partner is setting up a Night Shift.',
  nightover: 'The shift is over. Your partner can start another.'
};
const NET = {
  role: null, // 'host' | 'guest' | null
  live: false, // connected and in a game together
  status: '', // what the online card shows: '', 'making', 'offer', 'joining', 'answer', 'connecting', 'error'
  err: '',
  code: '', // this side's code to send
  draft: '', // what's pasted in the code box
  pc: null,
  dc: null,
  ice: NET_ICE,
  // host: every connected friend is a peer with its own seat (runner 2, 3 or 4), line, buttons and picture of
  // the game so far; NET.pc/NET.dc are the invite still waiting for the next friend (or, on a guest, the host)
  peers: [],
  pend: null,
  me: 1, // guest: which runner is ours (the host says, in 'start')
  nid: 0,
  sent: new Map(), // nid -> {key: last sent JSON}
  gsent: {},
  gref: {},
  snapN: 0,
  bgRef: null,
  rIn: null,
  rCnt: {},
  sfxQ: [],
  sfxAt: '',
  inUpd: false,
  hmode: '',
  // guest
  ents: new Map(),
  q: [],
  hm: 'play',
  cnt: {},
  lastIn: '',
  inT: 0,
  rxT: 0,
  lostMsg: ''
};
const netHost = () => NET.role === 'host' && NET.live;
const NET_SEATS = 3; // up to three friends online, runners 2 to 4
// a host-side friend: its own connection, buttons and delta state (what it has already been sent)
const netPeer = (pc, dc) => ({
  pc,
  dc,
  seat: 0,
  rIn: null,
  rInT: 0,
  rCnt: {},
  rxT: performance.now(),
  sent: new Map(),
  gsent: {},
  gref: {},
  bgRef: null,
  snapN: 0,
  fullNext: false,
  fullT: 0,
  helloed: false,
  friend: null
});
const netSeatPeer = s => NET.peers.find(q => q.seat === s);
// the lowest runner slot no friend holds, or 0 when all three are taken
function netFreeSeat() {
  for (let s = 1; s <= NET_SEATS; s++) if (!netSeatPeer(s)) return s;
  return 0;
}
const netGuest = () => NET.role === 'guest' && NET.live;
// true when runner 2's buttons come over the network, so this keyboard and pad drive runner 1 only
const netP2 = () => netHost();

/* ---------- invite codes ---------- */
const b64u = u8 => {
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000)
    s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64u = s => {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  const u = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return u;
};
// an SDP's ICE username fragment: names which invite a reply answers
const netUfrag = sdp => ((sdp || '').match(/a=ice-ufrag:(\S+)/) || [])[1] || '';
// forOffer: a reply carries the invite it answers, so a host holding a newer invite can tell it's stale
async function packCode(desc, forOffer) {
  const o = { t: desc.type, s: desc.sdp, v: APP_VERSION };
  if (forOffer) o.o = forOffer;
  const raw = new TextEncoder().encode(JSON.stringify(o));
  if (typeof CompressionStream === 'undefined') return 'CCT1p' + b64u(raw);
  const st = new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return 'CCT1z' + b64u(new Uint8Array(await new Response(st).arrayBuffer()));
}
async function unpackCode(code) {
  code = (code || '').replace(/\s+/g, '');
  const m = code.match(/CCT1([zp])([A-Za-z0-9_-]+)/);
  if (!m) throw new Error("That doesn't look like a Cyber City Tactics code.");
  let u = unb64u(m[2]);
  if (m[1] === 'z') {
    const st = new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    u = new Uint8Array(await new Response(st).arrayBuffer());
  }
  const o = JSON.parse(new TextDecoder().decode(u));
  return { type: o.t, sdp: o.s, v: o.v, o: typeof o.o === 'string' ? o.o : '' };
}
// codes are fixed once ICE gathering finishes (no trickle), so give it a few seconds at most
function iceDone(pc) {
  return new Promise(res => {
    if (pc.iceGatheringState === 'complete') return res();
    const t = setTimeout(res, 3500);
    pc.addEventListener('icegatheringstatechange', () => {
      if (pc.iceGatheringState === 'complete') {
        clearTimeout(t);
        res();
      }
    });
  });
}
function netPc(ice) {
  const pc = new RTCPeerConnection({ iceServers: ice || NET.ice });
  pc.addEventListener('connectionstatechange', () => {
    if (pc !== NET.pc) return;
    if (pc.connectionState === 'failed')
      netLost(
        NET.live
          ? 'The connection dropped.'
          : "Couldn't connect. Check both codes, or try on the same Wi-Fi.",
        NET.live
      );
  });
  NET.pc = pc;
  return pc;
}
// ?lobby= may only point at our own lobby, a workers.dev deploy of it, or a local one: a shared link can't
// quietly send room codes and invites somewhere else
function netLobbyOk(q) {
  try {
    const u = new URL(q);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password) return false;
    if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname)) return true;
    // only the game's own lobby: a link pointing the game at someone else's server could put a stranger
    // between you and your friend
    return u.origin === NET_LOBBY;
  } catch (e) {
    return false;
  }
}
function lobbyUrl() {
  if (typeof location === 'undefined') return '';
  try {
    const q = new URLSearchParams(location.search).get('lobby');
    if (q === 'off') return '';
    // the real lobby, or one on this machine for testing, rebuilt from its parts rather than passed through
    if (q && netLobbyOk(q)) {
      const u = new URL(q);
      if (u.origin === NET_LOBBY) return NET_LOBBY;
      // a local lobby: only the host name from a fixed list and a port number from the link, never its text
      const host = ['localhost', '127.0.0.1', '[::1]'].find(h => h === u.hostname) || 'localhost';
      const port = Number(u.port);
      return (
        'http://' + host + (Number.isInteger(port) && port > 0 && port < 65536 ? ':' + String(port) : '')
      );
    }
  } catch (e) {}
  return /^https?:$/.test(location.protocol) ? NET_LOBBY : '';
}
// the only requests the game ever makes to its lobby
const LOBBY_PATH = /^\/(ice|rooms(\/[A-Z0-9]{5}(\/(answer|reopen))?)?)(\?key=[A-Za-z0-9_%-]{1,64})?$/;
async function lobby(path, body) {
  if (!LOBBY_PATH.test(path)) throw new Error('not a lobby request');
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null,
    t = setTimeout(() => ctl && ctl.abort(), 6000);
  try {
    return await fetch(lobbyUrl() + path, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctl ? ctl.signal : undefined,
      cache: 'no-store'
    });
  } finally {
    clearTimeout(t);
  }
}
// relay passes from the lobby when it's there; plain STUN otherwise (or whatever a test pinned in NET.ice)
async function netIce() {
  if (NET.ice !== NET_ICE || !lobbyUrl()) return NET.ice;
  try {
    const r = await lobby('/ice');
    if (r.ok) {
      const d = await r.json();
      NET.relay = !!d.relay;
      if (Array.isArray(d.iceServers) && d.iceServers.length) return d.iceServers;
    }
  } catch (e) {}
  return NET.ice;
}
function netPollStop() {
  clearInterval(NET.pollT);
  NET.pollT = 0;
}
// the host waits for the friend's reply to land in the room
function netPollAnswer() {
  netPollStop();
  const room = NET.room,
    pend = NET.pend;
  // waits for the friend holding this invite (the first, or the next one once a game is going)
  const waiting = () => NET.room === room && NET.pend === pend && !!pend && !pend.helloed;
  NET.pollT = setInterval(async () => {
    if (!waiting()) return netPollStop();
    try {
      // the room's key proves this is the host: nobody else can read the friend's reply (it holds their address)
      const r = await lobby(
        '/rooms/' + room + '/answer' + (NET.roomKey ? '?key=' + encodeURIComponent(NET.roomKey) : '')
      );
      if (!waiting()) return;
      if (r.status === 200) {
        netPollStop();
        const d = await r.json();
        netAnswer(d.answer);
      } else if (r.status === 404) {
        netPollStop();
        if (NET.live) {
          // mid-game the invite for the next seat lapsed: put up a fresh one under the same room key
          NET.pend = null;
          netOpenSeat();
        } else netFail(new Error('That room expired. Host again for a new code.'));
      }
    } catch (e) {}
  }, 1500);
}
function netFail(e) {
  // a host whose room is gone has nothing left to rejoin: drop the code and the runner kept for it
  if (NET.role === 'host' && !NET.live) {
    NET.room = '';
  }
  NET.status = 'error';
  NET.err = (e && e.message) || String(e);
  if (G.mode === 'netlost') NET.lostMsg = NET.err; // a rejoin that didn't take: say why on the same card
  if (G.mode === 'online' || G.mode === 'netlost') renderOv();
}
// a fresh invite for the next friend: its own connection, waiting in NET.pc / NET.pend
async function netPendOffer() {
  const pc = netPc(await netIce()),
    peer = netPeer(pc, null);
  NET.pend = peer;
  netBind(pc.createDataChannel('cct', { ordered: true }), peer);
  await pc.setLocalDescription(await pc.createOffer());
  await iceDone(pc);
  if (pc !== NET.pc) return null;
  NET.code = await packCode(pc.localDescription);
  return pc;
}
// once a friend is in, the same room code opens again for the next one (up to three friends): the lobby's
// reopen swaps in a new invite under the host's room key. Without a lobby, a new long code to pass on.
// fresh: throw away an invite that's been waiting (a long-idle offer can fail to connect), e.g. after a drop
async function netOpenSeat(fresh) {
  if (fresh && NET.pend && !NET.pend.helloed && !NET.opening) {
    const old = NET.pend;
    NET.pend = null;
    if (NET.pc === old.pc) NET.pc = NET.dc = null;
    netPollStop();
    try {
      if (old.dc) old.dc.close();
    } catch (e) {}
    try {
      if (old.pc) old.pc.close();
    } catch (e) {}
  }
  if (NET.role !== 'host' || NET.opening || NET.pend || !netFreeSeat()) return;
  NET.opening = true;
  try {
    const pc = await netPendOffer();
    if (!pc) return;
    NET.draft = '';
    if (NET.room && NET.roomKey) {
      const r = await lobby('/rooms/' + NET.room + '/reopen', { offer: NET.code, key: NET.roomKey }).catch(
        () => null
      );
      if (pc !== NET.pc) return;
      if (r && r.ok) {
        if (!NET.live) NET.status = 'offer';
        netPollAnswer();
      } else NET.lobbyDown = true;
    } else if (!NET.live) NET.status = 'offer';
  } catch (e) {
  } finally {
    NET.opening = false;
    if (G.mode === 'online' || G.mode === 'nethub') renderOv();
  }
}
async function netStartHost() {
  netClose();
  NET.role = 'host';
  NET.status = 'making';
  renderOv();
  try {
    if (typeof RTCPeerConnection === 'undefined') throw new Error("This browser can't do online play.");
    const pc = netPc(await netIce());
    const peer = netPeer(pc, null);
    NET.pend = peer;
    netBind(pc.createDataChannel('cct', { ordered: true }), peer);
    await pc.setLocalDescription(await pc.createOffer());
    await iceDone(pc);
    if (pc !== NET.pc) return;
    NET.code = await packCode(pc.localDescription);
    NET.draft = '';
    NET.room = '';
    if (lobbyUrl())
      try {
        const r = await lobby('/rooms', { offer: NET.code });
        if (r.status === 201) {
          const d = await r.json();
          NET.room = d.code;
          NET.roomKey = d.key || '';
        }
      } catch (e) {}
    if (pc !== NET.pc) return;
    NET.lobbyDown = !!lobbyUrl() && !NET.room;
    NET.status = 'offer';
    if (NET.room) netPollAnswer();
  } catch (e) {
    return netFail(e);
  }
  if (G.mode === 'online') renderOv();
}
async function netAnswer(code) {
  try {
    const d = await unpackCode(code);
    if (d.type !== 'answer')
      throw new Error('That is an invite code. Paste the reply code your friend sent back.');
    // a reply to an invite we've since replaced: it can never connect. Put up a fresh invite (which also
    // clears the room's reply slot) and let the friend, who retries, answer that one
    if (d.o && NET.pc && NET.pc.localDescription && d.o !== netUfrag(NET.pc.localDescription.sdp)) {
      if (NET.room && NET.roomKey) {
        NET.pend = NET.pend || netPeer(NET.pc, NET.dc);
        netOpenSeat(true);
        return;
      }
      throw new Error('That reply is for an older invite code. Send your friend the current one.');
    }
    if (!NET.live) NET.status = 'connecting';
    renderOv();
    await NET.pc.setRemoteDescription({ type: 'answer', sdp: d.sdp });
    // a reply that hasn't become a line in 7 s won't: with a room, put up a fresh invite for the friend's retry
    const pend = NET.pend;
    if (NET.room && NET.roomKey && pend)
      setTimeout(() => {
        if (NET.role === 'host' && NET.pend === pend && !pend.helloed) netOpenSeat(true);
      }, 7000);
  } catch (e) {
    netFail(e);
  }
}
async function netStartJoin(code) {
  netClose();
  NET.role = 'guest';
  NET.status = 'joining';
  renderOv();
  let room = '';
  try {
    if (typeof RTCPeerConnection === 'undefined') throw new Error("This browser can't do online play.");
    code = (code || '').trim();
    // a five-letter room code: fetch the invite from the lobby
    if (NET_ROOM_RE.test(code)) {
      if (!lobbyUrl())
        throw new Error('Room codes need the online lobby. Ask the host for the long invite code.');
      let r;
      try {
        r = await lobby('/rooms/' + code.toUpperCase());
      } catch (e) {
        throw new Error(
          "Couldn't reach the lobby. Check your connection, or ask the host for the long invite code."
        );
      }
      if (r.status === 404)
        throw new Error('No room with that code. Check the letters, or ask the host to host again.');
      if (!r.ok) throw new Error("The lobby didn't answer. Ask the host for the long invite code.");
      room = code.toUpperCase();
      code = (await r.json()).offer;
    }
    const d = await unpackCode(code);
    if (d.type !== 'offer') throw new Error("That's a reply code. Paste the invite code from the host.");
    if (d.v && d.v.split('+')[0] !== APP_VERSION.split('+')[0])
      throw new Error(
        `The host is on version ${d.v.split('+')[0]} and you're on ${APP_VERSION.split('+')[0]}. Both reload the game and try again.`
      );
    const pc = netPc(await netIce());
    pc.addEventListener('datachannel', e => netBind(e.channel));
    await pc.setRemoteDescription({ type: 'offer', sdp: d.sdp });
    await pc.setLocalDescription(await pc.createAnswer());
    await iceDone(pc);
    if (pc !== NET.pc) return;
    NET.code = await packCode(pc.localDescription, netUfrag(d.sdp));
    NET.room = room;
    if (room) NET.lastRoom = room;
    NET.status = 'answer';
    if (room) {
      const r = await lobby('/rooms/' + room + '/answer', { answer: NET.code }).catch(() => null);
      // the host is still seating the friend before us: their room opens again in a moment, so knock again
      if (r && r.status === 409 && !NET.rejoining && (NET.joinTries = (NET.joinTries || 0) + 1) <= 6) {
        NET.status = 'joining';
        NET.err = '';
        if (G.mode === 'online') renderOv();
        setTimeout(() => {
          if (NET.role === 'guest' && !NET.live && NET.status === 'joining') netStartJoin(room);
        }, 2500);
        return;
      }
      if (r && r.status === 409)
        throw new Error(
          NET.rejoining
            ? "The host hasn't reopened the room yet. Give it a few seconds and try again."
            : "That room is full, or the host isn't taking more runners. Ask the host to host again."
        );
      NET.status = r && r.ok ? 'sent' : 'answer';
      NET.joinTries = 0;
      // the host may have swapped in a newer invite just as we fetched this one: if the line doesn't come up,
      // fetch whatever invite the room holds now and answer that (a few times)
      if (NET.status === 'sent')
        setTimeout(() => {
          if (
            NET.role === 'guest' &&
            !NET.live &&
            NET.status === 'sent' &&
            NET.pc === pc &&
            (NET.reTries = (NET.reTries || 0) + 1) <= 3
          )
            netStartJoin(room);
        }, 8000);
    }
  } catch (e) {
    return netFail(e);
  }
  if (G.mode === 'online') renderOv();
}
function netBind(dc, peer) {
  NET.dc = dc;
  if (peer) peer.dc = dc;
  dc.addEventListener('open', () => {
    if (peer ? peer.dc !== dc : dc !== NET.dc) return;
    if (NET.role === 'guest')
      netSend({
        k: 'hello',
        arch: G.pendArch[0],
        coat: pendCoat(0),
        trail: pendTrail(0)
      });
  });
  dc.addEventListener('message', e => {
    if (peer ? peer.dc !== dc : dc !== NET.dc) return;
    try {
      netRecv(e.data, peer);
    } catch (err) {
      console.error('Cyber City Tactics net message', err);
    }
  });
  dc.addEventListener('close', () => {
    if (peer) {
      if (peer.dc === dc) netPeerLost(peer, true);
    } else if (dc === NET.dc) netLost('The connection to the host dropped.', true);
  });
}
function netSendTo(dc, o) {
  if (!dc || dc.readyState !== 'open') return false;
  try {
    dc.send(typeof o === 'string' ? o : JSON.stringify(o));
    return true;
  } catch (e) {
    return false;
  }
}
// a guest talks to the host; the host talks to every friend at once
function netSend(o) {
  if (NET.role === 'host') {
    const msg = typeof o === 'string' ? o : JSON.stringify(o);
    let any = false;
    for (const q of NET.peers) any = netSendTo(q.dc, msg) || any;
    return any;
  }
  return netSendTo(NET.dc, o);
}
// tear everything down without telling anyone (used before starting over)
function netClose() {
  const conns = [[NET.pc, NET.dc]].concat(NET.peers.map(q => [q.pc, q.dc]));
  NET.pc = NET.dc = null;
  NET.peers = [];
  NET.pend = null;
  NET.opening = false;
  netPollStop();
  NET.room = '';
  NET.roomKey = '';
  NET.lobbyDown = false;
  NET.relay = false;
  for (const [pc, dc] of conns) {
    try {
      if (dc) dc.close();
    } catch (e) {}
    try {
      if (pc) pc.close();
    } catch (e) {}
  }
  NET.live = false;
  NET.role = null;
  NET.status = '';
  NET.err = '';
  NET.code = '';
  NET.me = 1;
  NET.sfxQ = [];
  NET.ents = new Map();
  NET.q = [];
  NET.cnt = {};
  NET.hmode = '';
  NET.waitFull = false;
}
// leaving on purpose: say goodbye first so the other side shows a clean message
function netLeave() {
  netSend({ k: 'bye' });
  const guest = NET.role === 'guest';
  netClose();
  if (guest) attract(); // put a valid street back behind the menus
}
// a runner whose friend isn't connected: off the street and out of the fight (not dropped from the crew, so
// nobody else's runner, color or controller moves), until that friend, or a new one, takes the seat
function netBench(p) {
  if (!p || p.netAway) return;
  p.netAway = true;
  if (p.heldBy) enemyRelease(p.heldBy);
  if (p.grab) releaseGrab(p);
  if (p.holding) dropProp(p);
  for (const q of PL) if (q.grab === p) releaseGrab(q);
  G.ents = G.ents.filter(e => e !== p);
  p.out = true;
  p.outX = null;
}
function netUnbench(p) {
  if (!p || !p.netAway) return;
  p.netAway = false;
  p.out = false;
  p.holding = null;
  p.inv = 90;
  p.hp = Math.max(p.hp, Math.round(p.maxHp * 0.6));
  if (p.lives < 1) p.lives = 1;
  const lead = PL.find(q => q !== p && !q.out) || PL[0];
  p.x = clamp(lead.x - 20, G.camX + 20, G.camX + W - 20);
  p.y = clamp(lead.y + 16, FY0 + 6, FY1);
  if ((G.mode === 'play' || G.mode === 'den' || G.ret === 'play' || G.ret === 'den') && !G.ents.includes(p))
    G.ents.push(p);
  say(p, (p.name || 'RUNNER') + ' IS IN', '#ffc63d', 70, 80);
}
// host: one friend's line went (dropped, or they left): their runner sits out, the room opens for them again
function netPeerLost(peer, dropped) {
  if (!NET.peers.includes(peer)) return;
  NET.peers = NET.peers.filter(q => q !== peer);
  try {
    if (peer.dc) peer.dc.close();
  } catch (e) {}
  try {
    if (peer.pc) peer.pc.close();
  } catch (e) {}
  const p = PL[peer.seat];
  if (p && G.mode !== 'nethub' && G.mode !== 'title') {
    // left on purpose from the newest seat: the runner goes with them; otherwise (a drop, or someone after
    // them still playing) the runner waits on the bench so they, or the next friend, can pick it back up
    if (!dropped && p === PL[PL.length - 1]) dropRunner();
    else netBench(p);
    G.texts.push({
      x: G.camX + W / 2,
      y: 140,
      z: 0,
      s: (p.name || 'A RUNNER') + (dropped ? ' DROPPED' : ' LEFT'),
      c: '#ff3d8b',
      life: 110,
      big: true
    });
  }
  if (!NET.peers.length) NET.live = false; // back to playing alone: this keyboard drives everything again
  if (NET.room && NET.roomKey && lobbyUrl()) netOpenSeat(true);
  else if (!NET.peers.length && !NET.room) netClose();
  if (G.mode === 'nethub' || G.mode === 'online') renderOv();
}
// dropped: the connection failed rather than someone choosing to leave, so a rejoin makes sense (guest side;
// on the host, a whole session going down)
function netLost(msg, dropped) {
  const role = NET.role;
  if (role === 'host') {
    for (const q of NET.peers.slice()) netPeerLost(q, dropped);
    if (G.mode === 'online') {
      NET.status = 'error';
      NET.err = msg;
      renderOv();
    }
    return;
  }
  netClose();
  if (role === 'guest') {
    NET.lostMsg = msg;
    NET.canRejoin = !!(dropped && NET.lastRoom && lobbyUrl());
    NET.rejoining = false;
    attract();
    musicPlay('title');
    setMode('netlost');
  }
}
// the host's tag while a friend is away: the room code to come back on
function netAwayTag() {
  if (NET.role !== 'host' || !NET.room) return '';
  const away = PL.filter(p => p.netAway).map(p => p.name);
  return away.length ? away.join(' · ') + ' AWAY · ROOM ' + NET.room + ' TO REJOIN' : '';
}

/* ---------- messages ---------- */
function netRecv(data, peer) {
  const fix = [];
  if (typeof data !== 'string' || data.length > NET_MAX_MSG) return;
  const m = JSON.parse(data, function (k, v) {
    if (v && typeof v === 'object' && v.$e !== undefined) {
      fix.push([this, k, v.$e]);
      return null;
    }
    return typeof v === 'string' ? safeStr(v) : v; // whatever comes over the wire, no markup in its strings
  });
  if (!m || typeof m !== 'object') return;
  NET.rxT = performance.now();
  if (NET.role === 'host') {
    if (!peer) return;
    peer.rxT = NET.rxT;
    const seated = NET.peers.includes(peer);
    if (m.k === 'in') {
      if (seated && netInOk(m)) {
        peer.rIn = m;
        peer.rInT = NET.rxT;
      }
    } else if (m.k === 'act' && seated) netRemoteAct(m.a, m.m, peer.seat);
    else if (m.k === 'hello' && !peer.helloed) {
      peer.helloed = true; // once per connection: a second hello can't swap runners mid-run
      netHostBegin(m, peer);
    } else if (m.k === 'full' && seated) netResync(peer);
    else if (m.k === 'bye' && seated) netPeerLost(peer, false);
    return;
  }
  if (m.k === 'start' && NET.role === 'guest') netGuestBegin(m);
  else if (m.k === 's' && NET.role === 'guest') {
    m.fix = fix;
    // snapshots are deltas: dropping one would leave stale pieces, so a long backlog asks for a fresh picture
    if (NET.waitFull && !m.f) return;
    if (m.f) NET.waitFull = false;
    NET.q.push(m);
    if (NET.q.length > 30) {
      NET.q = [];
      NET.waitFull = true;
      NET.fullAskT = 0;
    }
  } else if (m.k === 'bye')
    netLost(m.full ? 'That game is full: it already has four runners.' : 'The host left the game.', false);
}

/* ---------- host ---------- */
const netOwn = (o, k) => typeof k === 'string' && !!o && Object.prototype.hasOwnProperty.call(o, k);
// the friend's buttons: 13 flags of 0 or 1 and a small object of press counters, nothing else
function netInOk(m) {
  if (typeof m.h !== 'string' || !/^[01]{13}$/.test(m.h)) return false;
  const c = m.c;
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  for (const k of Object.keys(c)) if (!NET_ACTS.includes(k) || !Number.isFinite(c[k])) return false;
  return true;
}
// the friend fell behind: everything goes again in full on the next snapshot
function netResync(peer) {
  const now = performance.now();
  if (now - (peer.fullT || -1e9) < 1000) return;
  peer.fullT = now;
  peer.sent = new Map();
  peer.gsent = {};
  peer.gref = {};
  peer.bgRef = null;
  peer.fullNext = true;
}
// a friend said hello: give them a seat (the runner they had, if they dropped and came back, else the lowest
// free one), take their archetype and looks for it, and tell them which runner they are
function netHostBegin(m, peer) {
  const away = PL.findIndex((p, i) => i > 0 && p.netAway && !netSeatPeer(i)),
    seat = away > 0 ? away : netFreeSeat();
  if (!seat) {
    netSendTo(peer.dc, { k: 'bye', full: 1 });
    return;
  }
  peer.seat = seat;
  if (NET.pend === peer) {
    NET.pend = null;
    NET.pc = NET.dc = null; // the invite became this friend's line; the next friend gets a new one
  }
  NET.peers.push(peer);
  if (netOwn(ARCH, m.arch) && !archLocked(m.arch) && away < 0) G.pendArch[seat] = m.arch;
  G.pendCoat = (G.pendCoat || LEG.pendCoat || ['sig', 'sig']).slice();
  G.pendTrail = (G.pendTrail || LEG.pendTrail || ['none', 'none']).slice();
  // the friend's own unlocks aren't ours to check, so only looks this save has opened
  if (netOwn(COATS, m.coat) && (typeof coatOpen !== 'function' || coatOpen(m.coat)))
    G.pendCoat[seat] = m.coat;
  if (netOwn(TRAILS, m.trail) && (typeof trailOpen !== 'function' || trailOpen(m.trail)))
    G.pendTrail[seat] = m.trail;
  NET.live = true;
  NET.status = 'live';
  peer.friend = { arch: G.pendArch[seat] };
  netSendTo(peer.dc, { k: 'start', v: APP_VERSION, seat });
  netResync(peer);
  // more seats left: the room opens again for the next friend
  if (netFreeSeat()) netOpenSeat();
  // mid-run: the runner walks (back) in; between runs, the hub shows who's here
  if (G.mode === 'nethub' || G.mode === 'title' || G.mode === 'online') return setMode('nethub');
  if (PL[seat] && PL[seat].netAway) netUnbench(PL[seat]);
}
// each friend's buttons, as they last reported them, on their own runner
function netHostInput() {
  for (const peer of NET.peers) {
    const r = peer.rIn,
      s = INP[peer.seat];
    if (!r || !s) continue;
    // a friend reports at least every 10 frames; a quiet line lets go of the buttons instead of running on
    if (performance.now() - (peer.rInT || 0) > 300) {
      for (const a of NET_ACTS) s.held[a] = false;
      continue;
    }
    for (let i = 0; i < NET_ACTS.length; i++) {
      const a = NET_ACTS[i];
      s.held[a] = r.h.charCodeAt(i) === 49;
      const c = r.c[a] || 0;
      if (c !== (peer.rCnt[a] || 0)) {
        s.pressed[a] = true;
        peer.rCnt[a] = c;
      }
    }
  }
}
// numbers to 2 decimals and entities to {$e:nid}: smaller packets and stable deltas
function netNid(e) {
  if (!e.nid) e.nid = ++NET.nid;
  return e.nid;
}
const netIsEnt = v => v.team !== undefined && v.state !== undefined && v.x !== undefined;
function netJson(v, top) {
  return JSON.stringify(v, function (k, x) {
    if (typeof x === 'number') return Number.isInteger(x) ? x : Math.round(x * 100) / 100;
    if (x && typeof x === 'object' && x !== top && !Array.isArray(x) && netIsEnt(x)) return { $e: netNid(x) };
    if (typeof x === 'function') return undefined;
    return x;
  });
}
function netEntDelta(P, e, full) {
  const nid = netNid(e);
  let last = P.sent.get(nid);
  if (!last || full) P.sent.set(nid, (last = {}));
  const out = {};
  let n = 0;
  for (const k in e) {
    if (k.charCodeAt(0) === 95 || k === 'px' || k === 'py' || k === 'pz') continue; // _private and render caches
    const v = e[k];
    let j;
    if (k === 'd' && typeof DEF !== 'undefined' && v === DEF[e.kind]) j = '"$D"';
    else if (v === undefined || typeof v === 'function') continue;
    else j = netJson(v, e);
    if (last[k] !== j) {
      last[k] = j;
      out[k] = j;
      n++;
    }
  }
  for (const k in last)
    if (!(k in e) || e[k] === undefined) {
      if (last[k] !== '"$U"') {
        last[k] = '"$U"';
        out[k] = '"$U"';
        n++;
      }
    }
  return n
    ? '[' +
        nid +
        ',{' +
        Object.keys(out)
          .map(k => JSON.stringify(k) + ':' + out[k])
          .join(',') +
        '}]'
    : null;
}
function netFresh(list, cap) {
  const out = [];
  for (const q of list)
    if (!q._ns) {
      q._ns = 1;
      if (out.length < cap) out.push(q);
    }
  return out;
}
// one friend's next picture: only what changed since the last one they were sent (each friend has their own)
function netSnapshot(P) {
  const ents = G.ents.slice();
  for (const p of PL) if (!ents.includes(p)) ents.push(p);
  const parts = [];
  for (const e of ents) {
    const d = netEntDelta(P, e);
    if (d) parts.push(d);
  }
  // forget entities that are gone, so a reused object would resend in full
  const live = new Set(ents.map(netNid));
  for (const k of P.sent.keys()) if (!live.has(k)) P.sent.delete(k);
  // G: numbers and strings every time; objects when they're replaced, and re-checked a few times a second
  const g = {},
    deep = P.snapN++ % 8 === 0;
  for (const k of Object.keys(G)) {
    if (NET_GDENY.has(k) || k.charCodeAt(0) === 95) continue;
    const v = G[k];
    if (typeof v === 'function') continue;
    if (v && typeof v === 'object' && !deep && P.gref[k] === v) continue;
    P.gref[k] = v;
    const j = v === undefined ? '"$U"' : netJson(v);
    if (P.gsent[k] !== j) {
      P.gsent[k] = j;
      g[k] = j;
    }
  }
  for (const q of G.projs) netNid(q);
  const pk = netJson(G.picks);
  const pp = netJson(G.props);
  const head = {
    t: G.t,
    hm: G.mode,
    mu: typeof M !== 'undefined' ? M.cur : '',
    rn: G.rain.length > 0 ? 1 : 0,
    hg: typeof haggle !== 'undefined' ? haggle : null,
    o: G.ents.map(netNid),
    pl: PL.map(netNid),
    sx: NET.sfxOut || []
  };
  let out =
    '{"k":"s",' +
    (P.fullNext ? '"f":1,' : '') +
    netJson(head).slice(1, -1) +
    ',"e":[' +
    parts.join(',') +
    '],"g":{' +
    Object.keys(g)
      .map(k => JSON.stringify(k) + ':' + g[k])
      .join(',') +
    '},"pr":' +
    netJson(G.projs) +
    ',"np":' +
    netJson(netFresh(G.parts, 80)) +
    ',"nt":' +
    netJson(netFresh(G.texts, 20)) +
    ',"nf":' +
    netJson(netFresh(G.fx, 20));
  if (P.gsent.$pk !== pk) out += ',"pk":' + (P.gsent.$pk = pk);
  if (P.gsent.$pp !== pp) out += ',"pp":' + (P.gsent.$pp = pp);
  // the street's backdrop only when the scene changes, and the shared wallet and bag now and then
  if (G.bg !== P.bgRef) {
    P.bgRef = G.bg;
    out += ',"bg":' + netJson(G.bg);
  }
  if (deep || P.gref.$party !== PARTY.bag) {
    P.gref.$party = PARTY.bag;
    const pa = netJson(PARTY);
    if (P.gsent.$pa !== pa) out += ',"pa":' + (P.gsent.$pa = pa);
  }
  P.fullNext = false;
  return out + '}';
}
function netHostTick() {
  if (NET.role !== 'host') return;
  const now = performance.now();
  // a friend sends buttons several times a second; a quarter minute of silence is a dropped line
  for (const q of NET.peers.slice()) if (now - q.rxT > 15000) netPeerLost(q, true);
  if (!NET.live) return;
  // in a run, every seated friend has a runner on the street and every empty seat's runner sits out
  // (training stays a solo thing)
  if ((G.mode === 'play' || G.mode === 'den') && !G.training) {
    const top = Math.max(0, ...NET.peers.map(q => q.seat));
    while (PL.length <= top && PL.length < MAX_RUNNERS) if (!joinRunner()) break;
    for (let i = 1; i < PL.length; i++) {
      const p = PL[i];
      if (netSeatPeer(i)) {
        if (p.netAway) netUnbench(p);
      } else if (!p.netAway) netBench(p);
      else if (G.ents.includes(p)) G.ents = G.ents.filter(e => e !== p); // a scene reset put them back
    }
  }
  if (tick % 2) return;
  NET.sfxOut = NET.sfxQ.splice(0);
  NET.sfxAt = '';
  for (const q of NET.peers) {
    const dc = q.dc;
    if (!dc || dc.readyState !== 'open' || dc.bufferedAmount > 1 << 20) continue;
    netSendTo(dc, netSnapshot(q));
  }
}
// sounds and songs that happen on the host during a step play on the friend's side too
function netHookSfx() {
  for (const k of Object.keys(sfx)) {
    const f = sfx[k];
    if (typeof f !== 'function' || k === 'at') continue;
    sfx[k] = function () {
      if (NET.inUpd && NET.live && NET.sfxQ.length < 40) {
        // where it came from, whenever that changes (sfx.at on the other side)
        const at = A.at == null ? '' : Math.round(A.at);
        if (at !== NET.sfxAt) NET.sfxQ.push(['at', (NET.sfxAt = at)]);
        const a = [k];
        for (const x of arguments) if (typeof x === 'number' || typeof x === 'string') a.push(x);
        NET.sfxQ.push(a);
      }
      return f.apply(this, arguments);
    };
  }
}
netHookSfx();

/* ---------- guest ---------- */
function netGuestBegin(m) {
  NET.me = clamp((m && +m.seat) || 1, 1, NET_SEATS); // which runner the host gave us
  NET.live = true;
  NET.status = 'live';
  NET.ents = new Map();
  NET.q = [];
  NET.cnt = {};
  NET.rxT = performance.now();
  NET.theme = null;
  NET.greeted = false;
  // the title's backdrop stays up behind the "joining" card until the host's first picture replaces it
  G.projs = [];
  G.parts = [];
  G.texts = [];
  G.fx = [];
  G.picks = [];
  G.props = [];
  GHOST.e = null; // a ghost from an earlier solo ride isn't in this game
  G.arena = true;
  G.coop = true;
  G.world = false;
  G.den = false;
  G.training = false;
  G.dun = null;
  G.challenge = null;
  G.theme = 0;
  G.bg = null;
  G.fade = 1;
  G.run = { net: 1 };
  NET.hm = 'start';
  setMode('netwait');
}
function netApply(s) {
  const map = NET.ents;
  // shells first, so references inside this snapshot resolve to the objects they will become
  const shell = nid => {
    let e = map.get(nid);
    if (!e) map.set(nid, (e = { nid, _new: 1 }));
    return e;
  };
  for (const [nid] of s.e) shell(nid);
  for (const nid of s.o) shell(nid);
  for (const nid of s.pl) shell(nid);
  const pmap = new Map(G.projs.map(q => [q.nid, q]));
  for (const [holder, k, nid] of s.fix) holder[k] = map.get(nid) || pmap.get(nid) || null;
  for (const [nid, kv] of s.e) {
    const e = map.get(nid);
    for (const k in kv) {
      if (NET_PROTO.has(k)) continue;
      const v = kv[k];
      if (v === '$U') delete e[k];
      else if (k === 'd') e.d = v === '$D' ? DEF[kv.kind || e.kind] : v;
      else if (k === 'x' || k === 'y' || k === 'z') {
        const t = '_t' + k;
        if (e._new || e[k] === undefined || Math.abs(v - e[k]) > 60) e[k] = v;
        e[t] = v;
        e._k = 2;
      } else e[k] = v;
    }
    if (e.d === '$D') e.d = DEF[e.kind];
    delete e._new;
  }
  G.ents = s.o.map(n => map.get(n));
  PL = s.pl.map(n => map.get(n));
  const keep = new Set(s.o.concat(s.pl));
  for (const k of map.keys()) if (!keep.has(k)) map.delete(k);
  for (const k in s.g) {
    if (NET_PROTO.has(k)) continue;
    const v = s.g[k];
    if (k === 'camX') {
      if (Math.abs(v - G.camX) > 80) G.camX = v;
      G._tcam = v;
    } else G[k] = v === '$U' ? undefined : v;
  }
  // projectiles: keep the same objects where we can so they glide instead of popping
  G.projs = s.pr.map(q => {
    const old = pmap.get(q.nid);
    if (old && Math.abs(old.x - q.x) < 60) {
      const ox = old.x,
        oy = old.y,
        oz = old.z;
      Object.assign(old, q);
      old._tx = q.x;
      old._ty = q.y;
      old._tz = q.z;
      old.x = ox;
      old.y = oy;
      old.z = oz;
      old._k = 2;
      return old;
    }
    return q;
  });
  if (s.pk) G.picks = s.pk;
  if (s.pp) G.props = s.pp;
  for (const q of s.np) G.parts.push(q);
  for (const q of s.nt) G.texts.push(q);
  for (const q of s.nf) G.fx.push(q);
  if (Math.abs(s.t - G.t) > 6) G.t = s.t;
  if (s.pa) {
    for (const k of Object.keys(PARTY)) if (!(k in s.pa)) delete PARTY[k];
    for (const k of Object.keys(s.pa)) if (!NET_PROTO.has(k)) PARTY[k] = s.pa[k];
  }
  if (s.bg) G.bg = s.bg;
  if (typeof haggle !== 'undefined') haggle = s.hg || null;
  if (!!s.rn !== G.rain.length > 0) makeRain(!!s.rn);
  if (s.mu && typeof M !== 'undefined' && M.cur !== s.mu) musicPlay(s.mu);
  for (const a of s.sx) if (typeof sfx[a[0]] === 'function') sfx[a[0]].apply(sfx, a.slice(1));
  A.at = null;
  NET.hm = s.hm;
  // first picture: say which runner is yours
  const me = PL[NET.me];
  if (!NET.greeted && me && me.name && !G.banner && NET.hm === 'play') {
    NET.greeted = true;
    G.texts.push({
      x: G.camX + W / 2,
      y: 120,
      z: 0,
      s: 'YOU ARE ' + me.name,
      c: '#ffc63d',
      life: 120,
      big: true
    });
  }
}
// one guest frame: take the host's news, glide toward it, tick the cosmetic bits, report our buttons
function netGuestStep() {
  const q = NET.q.splice(0);
  for (const s of q) netApply(s);
  G.t++;
  const glide = o => {
    if (!(o._k > 0)) return;
    o.x += (o._tx - o.x) / o._k;
    o.y += (o._ty - o.y) / o._k;
    if (o._tz !== undefined) o.z += (o._tz - o.z) / o._k;
    o._k--;
  };
  for (const e of G.ents) glide(e);
  for (const pr of G.projs) glide(pr);
  if (G._tcam !== undefined) G.camX += (G._tcam - G.camX) * 0.5;
  for (const p of G.parts) {
    p.x += p.vx || 0;
    p.y += p.vy || 0;
    p.z += p.vz || 0;
    p.vz = (p.vz || 0) - 0.15;
    if (p.z < 0) {
      p.z = 0;
      p.vz *= -0.3;
      p.vx = (p.vx || 0) * 0.6;
    }
    p.life--;
  }
  G.parts = G.parts.filter(p => p.life > 0);
  if (G.parts.length > 240) G.parts.splice(0, G.parts.length - 240);
  for (const f of G.fx) f.life--;
  G.fx = G.fx.filter(f => f.life > 0);
  for (const tx of G.texts) {
    tx.z += 0.5;
    tx.life--;
  }
  G.texts = G.texts.filter(t => t.life > 0);
  const S = curS() || {};
  for (const r of G.rain) {
    r.y += r.s * (S.matrix ? 0.5 : 1);
    r.x -= S.matrix ? 0 : 1.2;
    if (r.y > H) {
      r.y = -10;
      r.x = rand(0, W + 40);
    }
  }
  // the host's menus: perks, pause, the run's end
  const hm = NET.hm;
  if (NET.optOut && NET.optOut !== hm) NET.optOut = '';
  if (NET_SHARED.has(hm) && hm !== NET.optOut && PL[NET.me] && (G.mode === 'play' || G.mode === 'netwait')) {
    G.sheetIdx = NET.me;
    setMode(hm);
    NET.shopSig = netShopSig();
  } else if (NET_SHARED.has(G.mode) && hm !== G.mode)
    setMode(hm === 'play' || hm === 'den' ? 'play' : 'netwait');
  else if (G.mode === 'play' && hm !== 'play' && hm !== 'den') setMode('netwait');
  else if (G.mode === 'netwait' && (hm === 'play' || hm === 'den') && PL.length) setMode('play');
  else if (G.mode === 'netwait' && NET.shownHm !== hm) renderOv();
  // the friend's sheet follows the mirrored runner (a point spent, an item equipped)
  if (G.mode === 'sheet' && tick % 6 === 0 && netSheetSig() !== NET.sheetSig) {
    const card = ov.querySelector('.card'),
      top = card ? card.scrollTop : 0;
    NET.sheetSig = netSheetSig();
    renderOv();
    const c2 = ov.querySelector('.card');
    if (c2) c2.scrollTop = top;
  }
  // a shared counter redraws when the wallet, the bag, the stock or runner 2 changes
  if (NET_SHARED.has(G.mode) && tick % 6 === 0 && netShopSig() !== NET.shopSig) {
    const card = ov.querySelector('.card'),
      top = card ? card.scrollTop : 0;
    NET.shopSig = netShopSig();
    renderOv();
    const c2 = ov.querySelector('.card');
    if (c2) c2.scrollTop = top;
  }
  // buttons: both local key maps and any pad count as "me"
  let h = '';
  for (const a of NET_ACTS) {
    const on = G.mode === 'play' && (INP[0].held[a] || INP[1].held[a]);
    h += on ? '1' : '0';
    if (G.mode === 'play' && (INP[0].pressed[a] || INP[1].pressed[a])) NET.cnt[a] = (NET.cnt[a] || 0) + 1;
  }
  const c = JSON.stringify(NET.cnt);
  NET.inT++;
  if (h + c !== NET.lastIn || NET.inT >= 10) {
    NET.lastIn = h + c;
    NET.inT = 0;
    netSend('{"k":"in","h":"' + h + '","c":' + c + '}');
  }
  if (NET.waitFull && performance.now() - (NET.fullAskT || 0) > 1000) {
    NET.fullAskT = performance.now();
    netSend({ k: 'full' });
  }
  if (performance.now() - NET.rxT > 15000) netLost('Lost touch with the host.', true);
}

/* ---------- screens ---------- */
function netInviteLink() {
  if (typeof location === 'undefined' || !/^https?:$/.test(location.protocol) || !NET.code) return '';
  try {
    if (window.top !== window) return ''; // inside a frame the address isn't one a friend can open
  } catch (e) {
    return '';
  }
  return (
    location.origin +
    location.pathname +
    (location.search || '') +
    (NET.room ? '#room=' + NET.room : '#join=' + NET.code)
  );
}
function netHtml(m) {
  if (m === 'netwait') {
    NET.shownHm = NET.hm;
    const over =
      NET.hm === 'arenaover' ||
      NET.hm === 'over' ||
      NET.hm === 'wiped' ||
      NET.hm === 'win' ||
      NET.hm === 'driveover' ||
      NET.hm === 'stealthover' ||
      NET.hm === 'flightover' ||
      NET.hm === 'heistover' ||
      NET.hm === 'parkover' ||
      NET.hm === 'gauntover' ||
      NET.hm === 'rushover' ||
      NET.hm === 'nightover';
    const what = NET_WAIT[NET.hm] || 'Your partner is in a menu.';
    const txt =
      NET.hm === 'arenaover'
        ? `The run is over: wave ${G.awave}, ${(G.score || 0).toLocaleString()} points. Your partner can start another one.`
        : what;
    return `<div class="card"><p class="eyebrow">Online co-op</p><h2>${over ? (NET.hm === 'win' ? 'You did it' : 'Run over') : 'One moment'}</h2><p>${txt}</p>
    <div class="row">${PL[NET.me] && (PL[NET.me].pts || PL[NET.me].spts) && !over ? '<button class="btn" data-a="netsheet">Your character (points to spend)</button>' : ''}<button class="btn ghost" data-a="netleave">Leave the game</button></div></div>`;
  }
  if (m === 'nethub') {
    const here = NET.peers
        .slice()
        .sort((a, b) => a.seat - b.seat)
        .map(
          q =>
            `<li><span style="color:${PALS[q.seat].acc}">●</span> <b>${NAMES[q.seat]}</b> (runner ${q.seat + 1})${q.friend && ARCH[q.friend.arch] ? ` · ${esc(ARCH[q.friend.arch].name)}` : ''}</li>`
        )
        .join(''),
      free = netFreeSeat(),
      more = NET.room
        ? `<p>${free ? `Room <b class="roomcode sm">${NET.room}</b> is still open: up to ${NET_SEATS - NET.peers.length} more friend${NET_SEATS - NET.peers.length === 1 ? '' : 's'} can join with it, now or mid-run.` : 'All four seats are taken.'}</p>`
        : free && NET.pend && NET.code
          ? `<details class="netmore"><summary>Invite another friend (long code)</summary><textarea class="netcode" readonly rows="3" aria-label="Invite code for the next friend">${esc(NET.code)}</textarea>
    <div class="row"><button class="btn sm" data-a="netcopy">Copy code</button></div>
    <textarea class="netcode" data-net="draft" rows="3" placeholder="Paste their reply code here" aria-label="Reply code"></textarea>
    <div class="row"><button class="btn sm" data-a="netconnect">Connect</button></div></details>`
          : '';
    return `<div class="card"><p class="eyebrow">Online co-op · connected</p><h2>${NET.peers.length > 1 ? 'Your crew is here' : 'Your friend is here'}</h2>
    <ul class="crew">${here}</ul>${more}
    <p>Pick what to play. Whatever you start, each friend joins it as their own runner: the Arena and its challenges, the campaign (new or continued), the Sprawl or a job; or they can watch you train. You run the menus, shops and briefings; they can spend their own points from their character sheets.</p>
    <div class="row"><button class="btn" data-a="arenapick">Arena</button><button class="btn ghost" data-a="pick">Campaign</button>${store.load('cs_save3') ? '<button class="btn ghost" data-a="cont">Continue campaign</button>' : ''}<button class="btn ghost" data-a="worldpick">The Sprawl</button><button class="btn ghost" data-a="nightpick">Night Shift</button>${rushOpen() ? '<button class="btn ghost" data-a="rushpick">Boss rush</button>' : ''}<button class="btn ghost" data-a="jobs">Jobs</button><button class="btn ghost" data-a="trainpick">Training (they watch)</button></div>
    <div class="row"><button class="btn ghost" data-a="netleave">End online game</button></div></div>`;
  }
  if (m === 'netmenu')
    return `<div class="card"><p class="eyebrow">Online co-op</p><h2>Paused for you</h2><p>The fight keeps going on your partner's screen while this is open.</p>
    <div class="row"><button class="btn" data-a="netresume">Back to the fight</button>${soundBtns()}<button class="btn ghost" data-a="netleave">Leave the game</button></div></div>`;
  if (m === 'netlost')
    return `<div class="card"><p class="eyebrow">Online co-op</p><h2>Disconnected</h2><p>${esc(NET.lostMsg || 'The connection dropped.')}</p>
    <div class="row">${NET.canRejoin ? `<button class="btn" data-a="netrejoin">Rejoin room ${esc(NET.lastRoom)}</button>` : ''}<button class="btn${NET.canRejoin ? ' ghost' : ''}" data-a="online">Online co-op</button><button class="btn ghost" data-a="back2title">Title</button></div></div>`;
  // the connect card
  const st = NET.status,
    busy = st === 'making' || st === 'joining' || st === 'connecting',
    lob = !!lobbyUrl(),
    err = st === 'error' ? `<p style="color:var(--neon)">${esc(NET.err)}</p>` : '';
  let body = '';
  const longHost = `<p><b>1.</b> Send this invite code to your friend.</p>
    <textarea class="netcode" readonly rows="3" aria-label="Your invite code">${esc(NET.code)}</textarea>
    <div class="row"><button class="btn sm" data-a="netcopy">Copy code</button></div>
    <p><b>2.</b> Paste the reply code they send back.</p>
    <textarea class="netcode" data-net="draft" rows="3" placeholder="Paste the reply code here" aria-label="Reply code">${esc(NET.draft)}</textarea>
    <div class="row"><button class="btn" data-a="netconnect"${busy ? ' disabled' : ''}>${st === 'connecting' ? 'Connecting…' : 'Connect'}</button></div>`;
  if (!NET.role || st === 'error' || st === '') {
    body = `<p>Play with up to three friends in other browsers, on other devices, anywhere: the Arena, the campaign or the Sprawl. One of you hosts; the other joins${lob ? ' with a five-letter room code' : ' by swapping two codes over chat or text'}. No accounts.</p>
    ${err}
    ${archHtml(1)}
    <div class="row"><button class="btn" data-a="nethost">Host a game</button><button class="btn ghost" data-a="netjoin">Join a game</button><button class="btn ghost" data-a="netback">Back</button></div>
    <p style="color:var(--muted);font-size:12.5px">Up to four runners: the host plays as Runner 1 and runs the menus; up to three friends join with the same room code, each as their own runner with the archetype and coat they choose above. ${lob ? 'The two browsers connect directly; when a network blocks that, the game is relayed through Cloudflare.' : 'Works best on the same Wi-Fi; across the internet it works on most home networks, but some office and school networks block direct connections.'}</p>`;
  } else if (NET.role === 'host') {
    const link = netInviteLink();
    if (st === 'making') body = '<p>Opening a room…</p>';
    else if (NET.room)
      body = `<p>Tell your friend this room code. They pick <b>Play online › Join a game</b> and type it in.</p>
    <div class="roomcode" aria-label="Room code ${NET.room.split('').join(' ')}">${NET.room}</div>
    <div class="row"><button class="btn sm" data-a="netcopyroom">Copy code</button>${link ? '<button class="btn sm ghost" data-a="netcopylink">Copy invite link</button>' : ''}<button class="btn sm ghost" data-a="netcancel">Cancel</button></div>
    <p style="color:var(--muted)">${st === 'connecting' ? 'Your friend is here. Connecting…' : 'Waiting for your friend… the room stays open for 15 minutes.'}</p>
    <details class="netmore"><summary>Trouble? Use long codes instead</summary>${longHost}</details>`;
    else
      body = `${NET.lobbyDown ? '<p style="color:var(--muted)">The lobby is unreachable right now, so this uses long codes.</p>' : ''}${longHost}
    <div class="row">${link ? '<button class="btn sm ghost" data-a="netcopylink">Copy invite link</button>' : ''}<button class="btn ghost" data-a="netcancel">Cancel</button></div>`;
  } else {
    body =
      st === 'joining'
        ? '<p>Joining…</p>'
        : st === 'sent'
          ? `<p>You're in the room. Connecting to the host…</p>
    <details class="netmore"><summary>Stuck? Send the host a long reply code</summary><textarea class="netcode" readonly rows="3" aria-label="Your reply code">${esc(NET.code)}</textarea>
    <div class="row"><button class="btn sm" data-a="netcopy">Copy code</button></div></details>
    <div class="row"><button class="btn ghost" data-a="netcancel">Cancel</button></div>`
          : st === 'answer'
            ? `<p><b>2.</b> Send this reply code back to the host. The game starts as soon as they paste it.</p>
    <textarea class="netcode" readonly rows="3" aria-label="Your reply code">${esc(NET.code)}</textarea>
    <div class="row"><button class="btn sm" data-a="netcopy">Copy code</button><button class="btn ghost" data-a="netcancel">Cancel</button></div>
    <p style="color:var(--muted)">Waiting for the host…</p>`
            : `<p>${lob ? 'Type the room code from the host (or paste a long invite code).' : '<b>1.</b> Paste the invite code from the host.'}</p>
    <textarea class="netcode${lob ? ' short' : ''}" data-net="draft" rows="${lob ? 1 : 3}" placeholder="${lob ? 'K7Q2X' : 'Paste the invite code here'}" aria-label="${lob ? 'Room code or invite code' : 'Invite code'}" autocapitalize="characters" spellcheck="false">${esc(NET.draft)}</textarea>
    <div class="row"><button class="btn" data-a="netanswer">${lob ? 'Join' : 'Make my reply code'}</button><button class="btn ghost" data-a="netcancel">Cancel</button></div>`;
  }
  return `<div class="card"><p class="eyebrow">Online co-op</p><h2>${NET.role === 'host' ? 'Host a game' : NET.role === 'guest' ? 'Join a game' : 'Play online'}</h2>${body}</div>`;
}
function netCopy(text, btn) {
  const done = () => {
    if (btn) btn.textContent = 'Copied';
  };
  try {
    if (navigator.clipboard && navigator.clipboard.writeText)
      return navigator.clipboard.writeText(text).then(done, () => netSelect());
  } catch (e) {}
  netSelect();
}
function netSelect() {
  const t = ov.querySelector('textarea.netcode[readonly]');
  if (t) {
    t.focus();
    t.select();
  }
}
// The friend's own character sheet: it draws from the mirrored runner, and the buttons that change something
// are run on the host, as runner 2, with the same code a local click would use.
const NET_REMOTE = new Set(['skill', 'attr', 'equip', 'unequip', 'spell', 'drop', 'lock', 'spsel']);
// Shops the friend shares with the host: they see the same counter and buy and sell as runner 2
const NET_SHARED = new Set(['npc', 'shop', 'trader', 'locker', 'safe']);
const NET_SHOP = new Set([
  'buy',
  'buyice',
  'cyber',
  'tech',
  'fbuy',
  'gmod',
  'hire',
  'learn',
  'reroll',
  'salvage',
  'sell',
  'sellcommon',
  'upgrade',
  'bmbuy',
  'haggle',
  'lock',
  'stash',
  'unstash',
  'equip',
  'unequip',
  'drop'
]);
// what the sheet shows, so it redraws only when one of those changes (not every time runner 2 moves)
function netSheetSig() {
  const p = PL[G.sheetIdx] || PL[0];
  if (!p) return '';
  return JSON.stringify([
    p.lvl,
    p.pts,
    p.spts,
    p.attr,
    p.sk,
    p.eq,
    p.spells,
    p.spell,
    p.cy,
    p.karma,
    p.maxHp,
    p.maxMp,
    PARTY.bag,
    PARTY.creds,
    G.sheetIdx,
    G.sheetTab
  ]);
}
function netShopSig() {
  return netSheetSig() + JSON.stringify([PARTY, G.stock, G.npc, G.shop, G.safeTab, G.wd && G.wd.bm, haggle]);
}
function netGuestSheet() {
  if (G.mode === 'sheet') return setMode('play');
  if (!PL[NET.me]) return;
  G.sheetIdx = NET.me;
  G.ret = 'play';
  setMode('sheet');
  NET.sheetSig = netSheetSig();
}
// what a friend's click may name: plain ids only, and only ones the table it points into really holds
const NET_PROTO = new Set(['__proto__', 'constructor', 'prototype']);
function netActOk(a, seat) {
  const parts = a.split(':'),
    name = parts[0],
    arg = parts[1],
    p = PL[seat];
  if (parts.length > 3 || parts.some(x => !/^[A-Za-z0-9_.-]{0,40}$/.test(x) || NET_PROTO.has(x)))
    return false;
  const tbl = {
    skill: typeof SKILLS !== 'undefined' && SKILLS,
    attr: p && p.attr,
    unequip: p && p.eq,
    reroll: p && p.eq,
    upgrade: p && p.eq,
    gmod: typeof GMODS !== 'undefined' && GMODS,
    cyber: typeof CYBER !== 'undefined' && CYBER,
    tech: typeof TECH !== 'undefined' && TECH,
    hire: typeof ALLIES !== 'undefined' && ALLIES,
    learn: typeof SPELLS !== 'undefined' && SPELLS,
    spsel: arg === 'arch' ? { arch: 1 } : typeof ACTIVES !== 'undefined' && ACTIVES
  }[name];
  if (tbl !== undefined && !netOwn(tbl, arg)) return false;
  if (name === 'spell') return !!p && /^\d+$/.test(arg) && +arg < (p.spells || []).length;
  return true;
}
// a friend's click on their own character sheet, or at the host's counter, run on the host as their runner
function netRemoteAct(a, mode, seat) {
  if (typeof a !== 'string' || a.length > 80 || !(seat >= 1) || !PL[seat] || !netActOk(a, seat)) return;
  const name = a.split(':')[0];
  // a shop click only counts while the host is still at that same counter
  const ok = NET_REMOTE.has(name) || (NET_SHOP.has(name) && NET_SHARED.has(G.mode) && mode === G.mode);
  if (!ok) return;
  const si = G.sheetIdx,
    btn = document.createElement('button');
  G.sheetIdx = seat;
  btn.dataset.a = a;
  btn.hidden = true;
  ov.appendChild(btn);
  try {
    btn.click();
  } finally {
    btn.remove();
    G.sheetIdx = si;
    if (G.mode !== 'play' && G.mode !== 'den') renderOv();
  }
}
// returns true when the action was an online one
function netAct(a, b) {
  // the friend at the host's counter: buying and selling run on the host as runner 2
  if (NET.role === 'guest' && NET.live && NET_SHARED.has(G.mode)) {
    if (a === 'leave' || a === 'close' || a === 'lockerback' || a === 'back2title') {
      NET.optOut = G.mode;
      setMode('netwait');
      return true;
    }
    if (a === 'sheet') {
      netGuestSheet();
      return true;
    }
    if (NET_SHOP.has(a)) {
      if (b && b.dataset) {
        netSend({ k: 'act', a: b.dataset.a, m: G.mode });
        sfx.click();
      }
      return true;
    }
    if (a !== 'who' && a !== 'stab' && a !== 'safetab' && a !== 'tree') return true; // the host's to press
  }
  if (NET.role === 'guest' && NET.live && G.mode === 'sheet') {
    if (a === 'close' || a === 'sheet') {
      setMode('play');
      return true;
    }
    if (NET_REMOTE.has(a)) {
      if (G.sheetIdx === NET.me && b && b.dataset) {
        netSend({ k: 'act', a: b.dataset.a });
        sfx.click();
      }
      return true;
    }
  }
  switch (a) {
    case 'netrejoin':
      NET.rejoining = true;
      NET.reTries = 0;
      netStartJoin(NET.lastRoom);
      return true;
    case 'netsheet':
      netGuestSheet();
      return true;
    case 'online':
      if (!NET.live) netClose();
      setMode('online');
      return true;
    case 'nethost':
      netStartHost();
      return true;
    case 'netjoin':
      netClose();
      NET.role = 'guest';
      NET.status = 'paste';
      renderOv();
      return true;
    case 'netanswer':
      NET.joinTries = 0;
      NET.reTries = 0;
      if (NET.draft.trim()) netStartJoin(NET.draft);
      return true;
    case 'netconnect':
      if (NET.draft.trim()) netAnswer(NET.draft);
      return true;
    case 'netcopy':
      netCopy(NET.code, b);
      return true;
    case 'netcopyroom':
      netCopy(NET.room, b);
      return true;
    case 'netcopylink':
      netCopy(netInviteLink(), b);
      return true;
    case 'netcancel':
      netClose();
      renderOv();
      return true;
    case 'netback':
      netClose();
      setMode('title');
      return true;
    case 'netresume':
      setMode('play');
      return true;
    case 'netleave':
      netLeave();
      musicPlay('title');
      attract();
      setMode('title');
      return true;
  }
  return false;
}
ov.addEventListener('input', e => {
  const t = e.target;
  if (t && t.dataset && t.dataset.net === 'draft') NET.draft = t.value;
});
// an invite link opens straight onto the join card with the code filled in
function netFromHash() {
  if (typeof location === 'undefined') return false;
  const m = (location.hash || '').match(/(?:join|room)=(CCT1[A-Za-z0-9_-]+|[A-Za-z0-9]{5})(?![A-Za-z0-9])/);
  if (!m) return false;
  try {
    history.replaceState(null, '', location.pathname + location.search);
  } catch (e) {}
  netClose();
  NET.role = 'guest';
  NET.status = 'paste';
  NET.draft = m[1];
  setMode('online');
  return true;
}
// a link opened while the game is already up (same page, new #room=…) works too
addEventListener('hashchange', () => {
  if (!NET.live) netFromHash();
});

// A quiet tag along the bottom: the friend watching a solo mode, or the host waiting for a dropped friend
function netDrawTag(t) {
  ctx.font = '600 13px Teko, Impact, sans-serif';
  const w = ctx.measureText(t).width + 20;
  ctx.fillStyle = 'rgba(11,8,18,.75)';
  ctx.fillRect(W / 2 - w / 2, BAND + H - 34, w, 20);
  txt(t, W / 2, BAND + H - 19, 13, '#45d2ff', 'center');
}
function netDrawTags() {
  if (G.mode !== 'play' && G.mode !== 'den') return;
  if (NET.role === 'guest' && NET.live && PL.length === 1)
    netDrawTag(G.training ? 'WATCHING · TRAINING IS SOLO' : 'WATCHING');
  else {
    const t = netAwayTag();
    if (t) netDrawTag(t);
  }
}
