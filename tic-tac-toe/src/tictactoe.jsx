import { useState, useEffect, useReducer, useRef } from "react";
import Peer from "peerjs";

const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const PREFIX = "neon-ttt-room-";
const empty = () => Array(9).fill(null);
const other = (m) => (m === "X" ? "O" : "X");
const lineOf = (b) => LINES.find(([a,c,d]) => b[a] && b[a] === b[c] && b[a] === b[d]);

const start = { board: empty(), turn: "X", round: 0, scores: { X: 0, O: 0, draw: 0 } };
function reducer(s, a) {
  if (a.type === "reset") return start;
  if (a.type === "round") {
    if (a.round !== s.round) return s;
    const round = s.round + 1;
    return { ...s, round, board: empty(), turn: round % 2 ? "O" : "X" };
  }
  if (a.mark !== s.turn || s.board[a.i] !== null || lineOf(s.board)) return s;
  const board = [...s.board];
  board[a.i] = a.mark;
  const scores = { ...s.scores };
  if (lineOf(board)) scores[a.mark]++;
  else if (board.every(Boolean)) scores.draw++;
  return { ...s, board, scores, turn: other(a.mark) };
}

function minimax(b, turn, depth) {
  if (lineOf(b)) return turn === "X" ? 10 - depth : depth - 10;
  if (b.every(Boolean)) return 0;
  const r = [];
  b.forEach((v, i) => {
    if (v) return;
    b[i] = turn;
    r.push(minimax(b, other(turn), depth + 1));
    b[i] = null;
  });
  return turn === "O" ? Math.max(...r) : Math.min(...r);
}

function computerMove(board, level) {
  const free = board.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  if (level === "easy") return free[Math.floor(Math.random() * free.length)];
  const rated = free.map((i) => {
    const b = [...board];
    b[i] = "O";
    return [minimax(b, "X", 1), i];
  });
  return rated.sort((a, b) => b[0] - a[0])[0][1];
}

const X = ({ x, y, color, d }) => (
  <g className="sym" style={{ animationDelay: d }}>
    <path d={`M${x-22} ${y-22}l44 44M${x+22} ${y-22}l-44 44`} stroke={color} strokeWidth="14" strokeLinecap="round" />
  </g>
);
const O = ({ x, y, d }) => (
  <circle className="sym" style={{ animationDelay: d }} cx={x} cy={y} r="24" fill="none" stroke="#00bfff" strokeWidth="12" />
);

const Logo = ({ loop }) => (
  <svg viewBox="0 0 400 420" className={`logo ${loop ? "loop" : ""}`} aria-hidden="true">
    <defs>
      <linearGradient id="grid" gradientUnits="userSpaceOnUse" x1="60" y1="120" x2="340" y2="380">
        <stop offset="0" stopColor="#ff00d4" /><stop offset=".3" stopColor="#ff6a00" />
        <stop offset=".5" stopColor="#ffb800" /><stop offset=".72" stopColor="#00b4ff" />
        <stop offset="1" stopColor="#7c00ff" />
      </linearGradient>
    </defs>
    <path className="spark" fill="#ffae00" d="M200 18Q206 54 242 60Q206 66 200 102Q194 66 158 60Q194 54 200 18Z" />
    <g fill="url(#grid)">
      {[150, 250].map((x) => (
        <path key={x} d={`M${x} 96c8 0 11 29 11 69v160c0 40-3 69-11 69s-11-29-11-69V165c0-40 3-69 11-69z`} />
      ))}
      {[195, 295].map((y) => (
        <path key={y} d={`M52 ${y}c0-8 30-11 73-11h150c43 0 73 3 73 11s-30 11-73 11H125c-43 0-73-3-73-11z`} />
      ))}
    </g>
    <X x={100} y={142} color="#c800ff" d=".1s" />
    <O x={300} y={142} d=".3s" />
    <X x={200} y={245} color="#ff8800" d=".5s" />
    <O x={100} y={348} d=".7s" />
    <X x={300} y={348} color="#a010ff" d=".9s" />
  </svg>
);

const Loader = ({ text }) => (
  <>
    <Logo loop />
    <p className="loading">{text}<span>.</span><span>.</span><span>.</span></p>
  </>
);

function ThemeIcon({ isDark }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {isDark ? (
        <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </>
      ) : (
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
      )}
    </svg>
  );
}

export default function TicTacToe() {
  const [isDark, setIsDark] = useState(() => {
    try { return localStorage.getItem("ttt-theme") !== "light"; } catch { return true; }
  });
  useEffect(() => {
    try { localStorage.setItem("ttt-theme", isDark ? "dark" : "light"); } catch { /* storage blocked */ }
  }, [isDark]);
  const [screen, setScreen] = useState("splash"); // splash, menu, online, loading, game
  const [mode, setMode] = useState("computer");
  const [level, setLevel] = useState("hard");
  const [game, dispatch] = useReducer(reducer, start);
  const [code, setCode] = useState("");
  const [input, setInput] = useState("");
  const [me, setMe] = useState("X");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const peerRef = useRef(null);
  const connRef = useRef(null);

  const line = lineOf(game.board);
  const over = Boolean(line) || game.board.every(Boolean);
  const myTurn = mode === "friend" || game.turn === (mode === "online" ? me : "X");

  const disconnect = () => {
    const peer = peerRef.current;
    peerRef.current = connRef.current = null;
    peer?.destroy();
    setCode("");
    setBusy("");
  };

  const home = (message = "") => {
    disconnect();
    dispatch({ type: "reset" });
    setError(message);
    setScreen(message ? "online" : "menu");
  };

  useEffect(() => {
    if (screen !== "splash" && screen !== "loading") return;
    const t = setTimeout(() => setScreen(screen === "splash" ? "menu" : "game"), 2200);
    return () => clearTimeout(t);
  }, [screen]);

  useEffect(() => () => peerRef.current?.destroy(), []);

  useEffect(() => {
    if (screen !== "game" || mode !== "computer" || game.turn !== "O" || over) return;
    const t = setTimeout(() => dispatch({ type: "move", mark: "O", i: computerMove(game.board, level) }), 600);
    return () => clearTimeout(t);
  }, [screen, mode, level, game, over]);

  const local = (m) => {
    setMode(m);
    dispatch({ type: "reset" });
    setScreen("loading");
  };

  const wire = (peer, conn, mark) => {
    connRef.current = conn;
    conn.on("open", () => {
      setMe(mark);
      setMode("online");
      setBusy("");
      dispatch({ type: "reset" });
      setScreen("loading");
    });
    conn.on("data", (msg) => {
      if (msg?.type === "move") dispatch({ type: "move", i: msg.i, mark: other(mark) });
      if (msg?.type === "round") dispatch({ type: "round", round: msg.round });
    });
    conn.on("close", () => peerRef.current === peer && home("Your friend left the game."));
  };

  const fail = (peer, message) => {
    if (peerRef.current !== peer || connRef.current?.open) return;
    home(message);
  };

  const host = () => {
    disconnect();
    setError("");
    setBusy("Creating room");
    const room = String(Math.floor(100000 + Math.random() * 900000));
    const peer = new Peer(PREFIX + room);
    peerRef.current = peer;
    peer.on("open", () => { setCode(room); setBusy("Waiting for your friend"); });
    peer.on("connection", (conn) => (connRef.current ? conn.close() : wire(peer, conn, "X")));
    peer.on("error", () => fail(peer, "Couldn't keep the room open. Please try again."));
  };

  const join = () => {
    disconnect();
    setError("");
    setBusy("Connecting");
    const peer = new Peer();
    peerRef.current = peer;
    peer.on("open", () => wire(peer, peer.connect(PREFIX + input, { reliable: true }), "O"));
    peer.on("error", (e) => fail(peer, e.type === "peer-unavailable" ? "No room found with that code." : "Connection failed. Please try again."));
    setTimeout(() => !connRef.current?.open && fail(peer, "Connection timed out. Try another network."), 15000);
  };

  const send = (msg) => connRef.current?.send(msg);

  const play = (i) => {
    if (!myTurn || game.board[i] || over) return;
    dispatch({ type: "move", i, mark: game.turn });
    if (mode === "online") send({ type: "move", i });
  };

  const nextRound = () => {
    dispatch({ type: "round", round: game.round });
    if (mode === "online") send({ type: "round", round: game.round });
  };

  const names = mode === "friend" ? { X: "Player X", O: "Player O" }
    : mode === "computer" ? { X: "You", O: "Computer" }
    : { [me]: "You", [other(me)]: "Friend" };
  const winner = line && game.board[line[0]];
  const status = winner ? `${names[winner]} ${names[winner] === "You" ? "win" : "wins"}!`
    : over ? "It's a draw"
    : names[game.turn] === "You" ? "Your turn" : `${names[game.turn]}'s turn`;
  const point = (i) => [50 + (i % 3) * 100, 50 + Math.floor(i / 3) * 100];

  return (
    <main className={`ttt ${isDark ? "" : "light"}`}>
      <style>{css}</style>
      <button className="theme" onClick={() => setIsDark(!isDark)}
        aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
        title={isDark ? "Light mode" : "Dark mode"}>
        <ThemeIcon isDark={isDark} />
      </button>
      <div className={`screen ${screen}`} key={screen}>
        {screen === "splash" && <Loader text="Loading" />}
        {screen === "loading" && <Loader text="Setting up your game" />}

        {screen === "menu" && (
          <>
            <Logo />
            <div className="actions">
            <h1>Tic Tac Toe</h1>
            <p>Choose how you want to play · v3</p>
            <button className="btn" onClick={() => setScreen("online")}>🌐 Online</button>
            <button className="btn" onClick={() => local("computer")}>🤖 Computer (offline)</button>
            <button className="btn" onClick={() => local("friend")}>👥 Multiplayer (same device)</button>
            </div>
          </>
        )}

        {screen === "online" && (busy ? (
          <>
            <Loader text={busy} />
            {code && <><div className="code">{code}</div><p>Enter this code on the other device</p></>}
            <button className="link" onClick={() => { disconnect(); setError(""); }}>✖ Cancel</button>
          </>
        ) : (
          <>
            <h1>Play online</h1>
            <button className="btn" onClick={host}>Create a room</button>
            <p>or join your friend</p>
            <input inputMode="numeric" maxLength={6} placeholder="6-digit code" aria-label="Room code"
              value={input} onChange={(e) => setInput(e.target.value.replace(/\D/g, ""))} />
            <button className="btn" disabled={input.length !== 6} onClick={join}>Join room</button>
            <p className="error" role="alert">{error}</p>
            <button className="link" onClick={() => home()}>← Back to menu</button>
          </>
        ))}

        {screen === "game" && (
          <>
            <div className="scores">
              {["X", "draw", "O"].map((k) => (
                <div key={k} className={`card ${k} ${!over && game.turn === k ? "active" : ""}`}>
                  <span>{k === "draw" ? "Draws" : `${names[k]} (${k})`}</span>
                  <b>{game.scores[k]}</b>
                </div>
              ))}
            </div>
            <h2 aria-live="polite">{status}</h2>
            <div className="board">
              {game.board.map((v, i) => (
                <button key={i} className={`cell ${v || ""} ${line?.includes(i) ? "won" : ""}`}
                  disabled={Boolean(v) || over || !myTurn} onClick={() => play(i)}
                  aria-label={`Square ${i + 1}: ${v || "empty"}`}>
                  {v && <span>{v === "X" ? "✕" : "◯"}</span>}
                </button>
              ))}
              {line && (
                <svg className="strike" viewBox="0 0 300 300">
                  <line pathLength="1" x1={point(line[0])[0]} y1={point(line[0])[1]} x2={point(line[2])[0]} y2={point(line[2])[1]} />
                </svg>
              )}
            </div>
            {mode === "computer" && (
              <button className="link" onClick={() => { setLevel(level === "easy" ? "hard" : "easy"); dispatch({ type: "reset" }); }}>
                Difficulty: {level === "easy" ? "Easy" : "Unbeatable"} (tap to change)
              </button>
            )}
            {(over || mode !== "online") && <button className="btn" onClick={nextRound}>🔄 Next round</button>}
            <button className="link" onClick={() => home()}>🏠 Main menu</button>
          </>
        )}
      </div>
      {document.fullscreenEnabled && (
        <button className="full" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())}>
          ⛶ Full screen
        </button>
      )}
    </main>
  );
}

const css = `
.ttt{min-height:100vh;display:grid;place-items:center;background:#000;color:#fff;font-family:system-ui,sans-serif;text-align:center;padding:16px;box-sizing:border-box}
.ttt *{box-sizing:border-box}
.screen{width:min(100%,360px);display:flex;flex-direction:column;align-items:center;gap:12px;animation:enter .5s ease both}
.ttt h1,.ttt h2,.ttt p{margin:0}
.ttt button,.ttt input{font:inherit;color:#fff}
.btn{width:100%;padding:14px;border-radius:99px;border:2px solid transparent;background:linear-gradient(#111,#111) padding-box,linear-gradient(90deg,#ff00d4,#ffb800,#00b4ff) border-box;cursor:pointer;transition:transform .2s,box-shadow .2s}
.btn:hover:not(:disabled){transform:translateY(-3px);box-shadow:0 0 22px #ff00d466}
.btn:disabled{opacity:.35;cursor:default}
.link{background:none;border:0;opacity:.7;cursor:pointer;padding:6px}
.ttt input{width:100%;padding:12px;text-align:center;font-size:1.4rem;letter-spacing:.2em;background:#111;border:1px solid #444;border-radius:14px}
.code{font-size:2.4rem;font-weight:700;letter-spacing:.2em;color:#ffb800;user-select:all}
.error{color:#ff6b81;min-height:1.3em}
.logo{width:min(70%,240px);overflow:visible;filter:drop-shadow(0 0 12px #ff00d455)}
.sym,.spark{transform-box:fill-box;transform-origin:center}
.sym{animation:pop .6s both}
.loop .sym{animation:cycle 2.2s infinite both}
.spark{animation:float 2.4s ease-in-out infinite}
.loading{text-transform:uppercase;letter-spacing:.2em;font-size:.75rem;opacity:.7}
.loading span{animation:blink 1.4s infinite}
.loading span:nth-child(2){animation-delay:.2s}.loading span:nth-child(3){animation-delay:.4s}
.scores{width:100%;display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.card{display:flex;flex-direction:column;padding:8px 2px;border-radius:14px;background:#111;border:1px solid #222;font-size:.85rem}
.card b{font-size:1.6rem}
.card.X.active{border-color:#c800ff;box-shadow:0 0 14px #c800ff88}
.card.O.active{border-color:#00bfff;box-shadow:0 0 14px #00bfff88}
.board{position:relative;width:100%;display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.ttt .cell{aspect-ratio:1;border:1px solid #2a2a40;border-radius:20px;background:#0d0d16;font-size:3.4rem;cursor:pointer;transition:transform .2s,background .3s}
.cell:hover:not(:disabled){background:#191930;transform:scale(1.04)}
.ttt .cell:disabled{cursor:default}
.cell span{display:block;animation:pop .35s both}
.ttt .cell.X{color:#d04bff;text-shadow:0 0 16px #c800ff}
.ttt .cell.O{color:#00d0ff;text-shadow:0 0 16px #00bfff}
.ttt .cell.won{background:#2b1a3d}
.strike{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.strike line{stroke:#ffb800;stroke-width:8;stroke-linecap:round;stroke-dasharray:1 2;animation:draw .5s both}
@keyframes enter{from{opacity:0;transform:translateY(24px) scale(.96)}}
@keyframes pop{from{opacity:0;transform:scale(.3)}}
@keyframes cycle{0%,100%{opacity:0;transform:scale(.4)}20%,75%{opacity:1;transform:scale(1)}}
@keyframes float{50%{transform:translateY(-8px) rotate(8deg) scale(1.1)}}
@keyframes blink{40%{opacity:.1}}
@keyframes draw{from{stroke-dashoffset:1}}
html,body,#root{margin:0!important;padding:0!important;width:100%!important;max-width:none!important;min-height:100%;border:0!important;background:#000!important;display:block!important}
.ttt{position:fixed;inset:0;min-height:0;overflow-y:auto;display:flex;flex-direction:column;align-items:center;background:radial-gradient(circle at 50% 30%,#1a0b2e,#000 70%);padding:max(12px,env(safe-area-inset-top)) 16px max(12px,env(safe-area-inset-bottom))}
.screen{margin:auto;flex-shrink:0;width:min(100%,420px);gap:clamp(8px,1.6vh,16px)}
.logo{width:auto;height:clamp(110px,30vh,320px);max-width:80%;flex-shrink:0;margin-bottom:8px}
.board{width:min(100%,50vh);min-width:230px}
.ttt .cell{font-size:clamp(2.2rem,8vh,4rem);padding:0}
.ttt .btn,.ttt .link,.ttt .full{border-radius:99px;min-height:46px;flex-shrink:0}
.ttt .link,.ttt .full{border:1px solid #444;background:#111;padding:8px 20px;cursor:pointer;opacity:1}
.ttt .full{margin-top:10px;font-size:.85rem}
@media (orientation:landscape) and (max-height:500px){.logo{height:30vh}.ttt .btn,.ttt .link{min-height:38px;padding:6px 20px}}
.ttt{position:fixed;inset:0;width:100%;min-height:0;overflow:auto;display:flex;padding:max(16px,env(safe-area-inset-top)) 16px max(16px,env(safe-area-inset-bottom));background:radial-gradient(circle at 50% 30%,#1a0b2e,#05030a 75%)}
.screen{margin:auto;width:min(100%,460px);flex-shrink:0;gap:clamp(8px,1.6vh,16px)}
.logo{flex-shrink:0;width:auto;height:min(32vh,70vw,360px);margin-bottom:8px;overflow:visible}
.actions{width:100%;display:flex;flex-direction:column;align-items:center;gap:12px}
.ttt h1{font-size:clamp(2rem,6vmin,3.4rem)}
.ttt .btn{min-height:52px;border-radius:99px;font-weight:600}
.ttt .link{min-height:44px;padding:8px 22px;border:1px solid #ffffff40;border-radius:99px;opacity:.9}
.ttt input{border-radius:99px}
.screen.game{width:min(100%,max(300px,min(640px,calc(100vh - 392px))))}
@media (min-width:800px) and (orientation:landscape){
.screen.menu{width:min(100%,1000px);display:grid;grid-template-columns:1fr 1fr;gap:6vw;align-items:center;justify-items:center}
.screen.menu .logo{height:min(70vh,40vw,520px)}
}
html,body,#root{margin:0!important;padding:0!important;width:100%!important;max-width:none!important;min-height:100%;border:0!important;background:#24104f!important}
.ttt{background:linear-gradient(160deg,#3b0f6f,#24104f 45%,#063a63)}
.ttt .btn{border:0;border-radius:999px;background:linear-gradient(90deg,#d900a8,#e85d00);box-shadow:0 6px 18px #0006}
.ttt .btn:nth-of-type(2){background:linear-gradient(90deg,#7c00ff,#0077ff)}
.ttt .btn:nth-of-type(3){background:linear-gradient(90deg,#0077ff,#00897b)}
.ttt .link{background:#ffffff1f;border-radius:999px}
.ttt .cell{border-radius:28%;background:#ffffff14;border-color:#ffffff30}
.ttt .card{border-radius:999px;background:#ffffff14}
.ttt{padding-top:calc(68px + env(safe-area-inset-top))}
.ttt .theme{position:fixed;z-index:5;top:calc(14px + env(safe-area-inset-top));right:14px;width:44px;height:44px;display:grid;place-items:center;border-radius:50%;border:1px solid #ffffff40;background:#15101f;cursor:pointer}
.ttt.light{color:#1a1430;background:radial-gradient(circle at 50% 30%,#fff,#ece7ff 80%)}
.ttt.light button,.ttt.light input{color:#1a1430}
.ttt.light .theme,.ttt.light .card,.ttt.light input,.ttt.light .cell{background:#fff;border-color:#c9c0ee}
.ttt.light .btn{background:linear-gradient(#fff,#fff) padding-box,linear-gradient(90deg,#ff00d4,#ffb800,#00b4ff) border-box}
.ttt.light .link{border-color:#1a143050}
.ttt.light .cell.X{color:#9b00d6}
.ttt.light .cell.O{color:#0079c2}
.ttt.light .cell.won{background:#ffe9a8}
.ttt.light .code,.ttt.light .error{color:#a63a00}
@media (prefers-reduced-motion:reduce){.ttt *{animation:none!important;transition:none!important}}
`;