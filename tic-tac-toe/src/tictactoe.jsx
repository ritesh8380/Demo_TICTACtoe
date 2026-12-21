import { useState, useEffect } from "react";

const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

const getWinner = (b) => {
  const line = LINES.find(([a, c, d]) => b[a] && b[a] === b[c] && b[a] === b[d]);
  return line ? { mark: b[line[0]], line } : null;
};

const freeCells = (b) => b.map((v, i) => (v ? null : i)).filter((i) => i !== null);

// Minimax: positive score favours O (the computer)
function score(b, turn, depth) {
  const win = getWinner(b);
  if (win) return win.mark === "O" ? 10 - depth : depth - 10;
  const free = freeCells(b);
  if (!free.length) return 0;
  const results = free.map((i) => {
    const next = [...b];
    next[i] = turn;
    return score(next, turn === "O" ? "X" : "O", depth + 1);
  });
  return turn === "O" ? Math.max(...results) : Math.min(...results);
}

function computerMove(b, level) {
  const free = freeCells(b);
  if (level === "easy") return free[Math.floor(Math.random() * free.length)];
  const rated = free.map((i) => {
    const next = [...b];
    next[i] = "O";
    return { i, s: score(next, "X", 1) };
  });
  const best = Math.max(...rated.map((r) => r.s));
  const top = rated.filter((r) => r.s === best);
  return top[Math.floor(Math.random() * top.length)].i;
}

const Mark = ({ type, ghost }) => (
  <svg viewBox="0 0 100 100" className={`mark ${type} ${ghost ? "ghost" : ""}`} aria-hidden="true">
    {type === "X" ? (
      <>
        <path d="M24 24 L76 76" pathLength="1" />
        <path d="M76 24 L24 76" pathLength="1" />
      </>
    ) : (
      <circle cx="50" cy="50" r="29" pathLength="1" />
    )}
  </svg>
);

const empty = () => Array(9).fill(null);

export default function TicTacToe() {
  const [board, setBoard] = useState(empty);
  const [turn, setTurn] = useState("X");
  const [starter, setStarter] = useState("X");
  const [mode, setMode] = useState("hard");
  const [scores, setScores] = useState({ X: 0, O: 0, draw: 0 });

  const win = getWinner(board);
  const draw = !win && board.every(Boolean);
  const over = Boolean(win) || draw;
  const thinking = mode !== "friend" && turn === "O" && !over;

  const play = (i) => {
    if (board[i] || over) return;
    const next = [...board];
    next[i] = turn;
    setBoard(next);
    setTurn(turn === "X" ? "O" : "X");
    const result = getWinner(next);
    if (result) setScores((s) => ({ ...s, [result.mark]: s[result.mark] + 1 }));
    else if (next.every(Boolean)) setScores((s) => ({ ...s, draw: s.draw + 1 }));
  };

  useEffect(() => {
    if (!thinking) return;
    const t = setTimeout(() => play(computerMove(board, mode)), 550);
    return () => clearTimeout(t);
  }, [board, turn, mode]);

  const newRound = () => {
    const s = starter === "X" ? "O" : "X";
    setStarter(s);
    setTurn(s);
    setBoard(empty());
  };

  const changeMode = (m) => {
    setMode(m);
    setBoard(empty());
    setTurn("X");
    setStarter("X");
    setScores({ X: 0, O: 0, draw: 0 });
  };

  const vs = mode !== "friend";
  const names = { X: vs ? "You" : "Player X", O: vs ? "Computer" : "Player O" };
  const status = win
    ? vs ? (win.mark === "X" ? "You win!" : "Computer wins") : `${names[win.mark]} wins!`
    : draw ? "It's a draw"
    : thinking ? "Computer is thinking…"
    : vs ? "Your turn" : `${names[turn]}'s turn`;

  // Winning stroke, in a 300 x 300 coordinate space
  const center = (i) => [50 + (i % 3) * 100, 50 + Math.floor(i / 3) * 100];
  const strike = win && [center(win.line[0]), center(win.line[2])];

  return (
    <div className="ttt">
      <style>{css}</style>
      <h1>Tic-Tac-Toe</h1>

      <div className="modes" role="group" aria-label="Game mode">
        {[["easy", "Easy"], ["hard", "Unbeatable"], ["friend", "2 players"]].map(([k, label]) => (
          <button key={k} className={mode === k ? "on" : ""} aria-pressed={mode === k} onClick={() => changeMode(k)}>
            {label}
          </button>
        ))}
      </div>

      <div className="scores">
        {["X", "draw", "O"].map((k) => (
          <div key={k} className={`card ${k} ${!over && turn === k ? "active" : ""}`}>
            <span>{k === "draw" ? "Draws" : names[k]}</span>
            <strong key={scores[k]}>{scores[k]}</strong>
          </div>
        ))}
      </div>

      <p className={`status ${win ? win.mark : ""}`} aria-live="polite">{status}</p>

      <div className="board">
        {board.map((v, i) => (
          <button
            key={i}
            className={`cell ${win?.line.includes(i) ? `won ${win.mark}` : ""} ${over && !win?.line.includes(i) ? "dim" : ""}`}
            onClick={() => !thinking && play(i)}
            disabled={Boolean(v) || over || thinking}
            aria-label={`Square ${i + 1}: ${v || "empty"}`}
          >
            {v ? <Mark type={v} /> : !over && !thinking && <Mark type={turn} ghost />}
          </button>
        ))}
        {strike && (
          <svg className={`strike ${win.mark}`} viewBox="0 0 300 300">
            <line x1={strike[0][0]} y1={strike[0][1]} x2={strike[1][0]} y2={strike[1][1]} pathLength="1" />
          </svg>
        )}
        {win && !(vs && win.mark === "O") && (
          <div className="confetti" aria-hidden="true">
            {Array.from({ length: 36 }, (_, i) => (
              <i key={i} style={{
                left: `${(i * 37) % 100}%`,
                background: ["#ff6b81", "#3ee6c1", "#ffd166"][i % 3],
                animationDelay: `${(i % 9) * 0.07}s`,
              }} />
            ))}
          </div>
        )}
      </div>

      <button className="again" onClick={newRound}>{over ? "Play next round" : "Restart round"}</button>
    </div>
  );
}

const css = `
@import url('https://fonts.googleapis.com/css2?family=Fredoka:wght@400;600&display=swap');
.ttt{--x:#ff6b81;--o:#3ee6c1;--tile:#3b2f7a;min-height:100vh;box-sizing:border-box;padding:24px 16px;display:flex;flex-direction:column;align-items:center;gap:14px;background:radial-gradient(circle at 50% 0,#43338f,#1d1648 70%);color:#f6f3ff;font-family:Fredoka,system-ui,sans-serif}
.ttt h1{margin:0;font-size:clamp(2rem,8vw,2.8rem);font-weight:600}
.ttt button{font:inherit;color:inherit;border:0;cursor:pointer}
.ttt button:disabled{cursor:default}
.ttt button:focus-visible{outline:3px solid #ffd166;outline-offset:3px}
.modes{display:flex;gap:4px;padding:4px;background:#150f38;border-radius:99px}
.modes button{padding:8px 14px;border-radius:99px;background:none}
.modes button.on{background:#ffd166;color:#1d1648;font-weight:600}
.scores,.board{width:min(92vw,380px)}
.scores{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.card{display:flex;flex-direction:column;align-items:center;padding:8px;border-radius:14px;background:#2b2162;border-bottom:4px solid transparent;transition:.25s}
.card strong{font-size:1.7rem;animation:pop .4s}
.card.X strong{color:var(--x)}.card.O strong{color:var(--o)}
.card.X.active{border-color:var(--x);transform:translateY(-3px)}
.card.O.active{border-color:var(--o);transform:translateY(-3px)}
.status{margin:0;font-size:1.3rem;min-height:1.6em}
.status.X{color:var(--x)}.status.O{color:var(--o)}
.board{position:relative;display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
.cell{aspect-ratio:1;padding:8%;border-radius:22px;background:var(--tile);box-shadow:0 7px 0 #241b57;transition:transform .15s,opacity .3s,background .3s}
.cell:not(:disabled):hover{transform:translateY(-4px);background:#4a3c97}
.cell:not(:disabled):active{transform:translateY(5px);box-shadow:0 2px 0 #241b57}
.cell.won{animation:pop .5s .2s}
.cell.won.X{background:#6d2f66}.cell.won.O{background:#1f5c70}
.cell.dim{opacity:.45}
.mark{width:100%;height:100%;display:block;fill:none;stroke-width:13;stroke-linecap:round}
.mark.X{stroke:var(--x)}.mark.O{stroke:var(--o)}
.mark *{stroke-dasharray:1 2;animation:draw .35s ease-out both}
.mark path+path{animation-delay:.15s}
.mark.ghost{opacity:0}.mark.ghost *{animation:none}
.cell:hover .ghost,.cell:focus-visible .ghost{opacity:.25}
.strike{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.strike line{stroke:#fff;stroke-width:9;stroke-linecap:round;stroke-dasharray:1 2;animation:draw .45s .25s ease-out both}
.again{padding:13px 30px;margin-top:6px;border-radius:99px;background:#ffd166;color:#1d1648!important;font-weight:600!important;box-shadow:0 6px 0 #b98a2b;transition:transform .12s}
.again:active{transform:translateY(4px);box-shadow:0 2px 0 #b98a2b}
.confetti{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.confetti i{position:absolute;top:-14px;width:8px;height:14px;border-radius:2px;animation:fall 1.6s ease-in forwards}
@keyframes draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes pop{50%{transform:scale(1.12)}}
@keyframes fall{to{transform:translateY(440px) rotate(540deg);opacity:0}}
@media (prefers-reduced-motion:reduce){.ttt *{animation:none!important;transition:none!important}.confetti{display:none}}
`;