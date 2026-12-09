import type { Ctx, TVApp } from "../types";

export default function tictactoeApp(ctx: Ctx): TVApp {
  const { getFrom, on } = ctx;
  return {
      n: "Tic-Tac-Toe",
      bg: "linear-gradient(135deg,#bf5af2,#6e2bb5)",
      ic: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/></svg>',
      run(b) {
        const L = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
        let bd: string[] = Array(9).fill("");
        let turn = "X";
        b.innerHTML = `<div class="tt"><h2 id="ttm">X's turn</h2><div class="ttg">${bd.map((_, i) => `<button class="ttc" data-ci="${i}"></button>`).join("")}</div><button class="bt" data-new>New game</button></div>`;
        const win3 = () => L.find(([x, y, z]) => bd[x] && bd[x] == bd[y] && bd[x] == bd[z]);
        const draw = () => {
          const w = win3();
          getFrom(b, "#ttm").textContent = w ? `${bd[w[0]]} wins!` : bd.every(Boolean) ? "Draw" : `${turn}'s turn`;
          b.querySelectorAll<HTMLElement>(".ttc").forEach((el, i) => {
            el.textContent = bd[i];
            el.classList.toggle("w", !!w && w.includes(i));
          });
        };
        on(b, "[data-ci]", (t) => {
          const i = Number(t.dataset.ci);
          if (bd[i] || win3()) return;
          bd[i] = turn;
          turn = turn == "X" ? "O" : "X";
          draw();
        });
        on(b, "[data-new]", () => {
          bd = Array(9).fill("");
          turn = "X";
          draw();
        });
      },
    };
}
