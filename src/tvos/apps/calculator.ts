import type { Ctx, TVApp } from "../types";

export default function calculatorApp(ctx: Ctx): TVApp {
  const { getFrom, on } = ctx;
  return {
      n: "Calculator",
      bg: "linear-gradient(135deg,#ff9f0a,#c76a00)",
      ic: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="3" fill="none" stroke="#fff" stroke-width="1.8"/><path d="M8 7h8M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none"/></svg>',
      run(b) {
        const keys = ["C", "±", "%", "÷", "7", "8", "9", "×", "4", "5", "6", "−", "1", "2", "3", "+", "0", ".", "="];
        b.innerHTML = `<div class="calc"><div class="cd" id="cd">0</div><div class="ck">${keys.map((k) => `<button class="bt${"÷×−+=".includes(k) ? " op" : ""}${k == "0" ? " z" : ""}" data-k="${k}">${k}</button>`).join("")}</div></div>`;
        let cur = "0";
        let acc: number | null = null;
        let op = "";
        let fresh = true;
        const calc = (a: number, o: string, v: number) =>
          o == "+" ? a + v : o == "−" ? a - v : o == "×" ? a * v : o == "÷" ? (v ? a / v : NaN) : v;
        on(b, "[data-k]", (t) => {
          const k = t.dataset.k || "";
          if (k.length == 1 && k >= "0" && k <= "9") {
            cur = fresh || cur == "0" ? k : cur + k;
            fresh = false;
          } else if (k == ".") {
            if (fresh) {
              cur = "0.";
              fresh = false;
            } else if (!cur.includes(".")) cur += ".";
          } else if (k == "C") {
            cur = "0";
            acc = null;
            op = "";
            fresh = true;
          } else if (k == "±") cur = String(-Number(cur));
          else if (k == "%") cur = String(Number(cur) / 100);
          else {
            if (acc !== null && op && !fresh)
              cur = String(+calc(acc, op, Number(cur)).toPrecision(12));
            acc = Number(cur);
            op = k == "=" ? "" : k;
            fresh = true;
          }
          getFrom(b, "#cd").textContent =
            cur.length > 12 ? Number(cur).toPrecision(9) : cur;
        });
      },
    };
}
